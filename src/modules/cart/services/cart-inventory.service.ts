import { Injectable } from '@nestjs/common';
import { InventoryService } from '../../product/services/inventory.service';
import { Cart } from '../entities/cart.entity';
import { CartInventoryValidation } from '../interfaces/cart-operation.interface';
import type { ProductId, CompanyId } from '../../../common/types/branded-types';
import { v4 as uuidv4 } from 'uuid';
import {
  CircuitBreakerProtected,
  CircuitBreakerWithFallback,
} from '../../../common/decorators/circuit-breaker.decorator';

@Injectable()
export class CartInventoryService {
  constructor(private readonly inventoryService: InventoryService) {}

  /**
   * Check if product quantity is available with circuit breaker protection
   */
  @CircuitBreakerWithFallback(
    // Fallback function returns conservative response when service is down
    async () => {
      return { available: false, availableQuantity: 0, fromFallback: true };
    },
    {
      name: 'checkAvailability',
      timeout: 5000,
      errorThresholdPercentage: 60,
      resetTimeout: 20000,
    },
  )
  async checkAvailability(
    productId: ProductId,
    quantity: number,
    _companyId: CompanyId,
  ): Promise<{
    available: boolean;
    availableQuantity: number;
    fromFallback?: boolean;
  }> {
    const inventory =
      await this.inventoryService.getInventoryByProduct(productId);

    if (!inventory) {
      return { available: false, availableQuantity: 0 };
    }

    const actualAvailable =
      inventory.quantityAvailable - inventory.quantityReserved;
    const available = actualAvailable >= quantity;
    return {
      available,
      availableQuantity: actualAvailable,
    };
  }

  /**
   * Validate all items in cart for availability
   */
  async validateCartInventory(cart: Cart): Promise<CartInventoryValidation> {
    const validationResults = await Promise.all(
      cart.items.map(async (item) => {
        const availability = await this.checkAvailability(
          item.productId,
          item.quantity,
          cart.companyId as CompanyId,
        );

        return {
          itemId: item.id,
          productId: item.productId,
          requestedQuantity: item.quantity,
          availableQuantity: availability.availableQuantity,
          available: availability.available,
          message: availability.available
            ? undefined
            : `Only ${availability.availableQuantity} available`,
        };
      }),
    );

    const isValid = validationResults.every((result) => result.available);

    return {
      isValid,
      items: validationResults,
      reservationToken: isValid ? this.generateReservationToken() : undefined,
    };
  }

  /**
   * Reserve inventory for checkout using atomic operations with circuit breaker
   */
  @CircuitBreakerProtected({
    name: 'reserveInventory',
    timeout: 10000, // 10 seconds for reservation operations
    errorThresholdPercentage: 50,
    resetTimeout: 30000,
  })
  async reserveCartInventory(
    cart: Cart,
    reservationMinutes = 15,
  ): Promise<string> {
    const mainReservationToken = this.generateReservationToken();

    // Reserve each item's inventory atomically
    const reservationResults = await Promise.all(
      cart.items.map(async (item) => {
        const result = await this.inventoryService.reserveInventoryAtomic(
          item.productId,
          item.quantity,
          undefined, // Let the service generate a token
          reservationMinutes,
        );
        return { itemId: item.id, ...result };
      }),
    );

    // Check if all reservations succeeded
    const allSuccessful = reservationResults.every((r) => r.success);
    if (!allSuccessful) {
      // Rollback successful reservations
      await Promise.all(
        reservationResults
          .filter((r) => r.success)
          .map((r) =>
            this.inventoryService.releaseReservationByToken(r.reservationToken),
          ),
      );
      throw new Error('Failed to reserve inventory for all items');
    }

    return mainReservationToken;
  }

  /**
   * Reserve single product inventory atomically
   */
  async reserveProductInventory(
    productId: ProductId,
    quantity: number,
    ttlMinutes = 15,
  ): Promise<{
    success: boolean;
    reservationToken?: string;
    message?: string;
  }> {
    try {
      const result = await this.inventoryService.reserveInventoryAtomic(
        productId,
        quantity,
        undefined,
        ttlMinutes,
      );

      if (!result.success) {
        return {
          success: false,
          message: 'Insufficient inventory available',
        };
      }

      return {
        success: true,
        reservationToken: result.reservationToken,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Reservation failed',
      };
    }
  }

  /**
   * Release reserved inventory
   */
  async releaseReservation(cart: Cart): Promise<void> {
    // Release reservation for each item
    await Promise.all(
      cart.items.map(async (item) => {
        const inventory = await this.inventoryService.getInventoryByProduct(
          item.productId,
        );
        if (inventory && inventory.quantityReserved > 0) {
          await this.inventoryService.releaseReservation(
            inventory.id,
            Math.min(item.quantity, inventory.quantityReserved),
          );
        }
      }),
    );
  }

  /**
   * Generate unique reservation token
   */
  private generateReservationToken(): string {
    return `res_${uuidv4()}`;
  }

  /**
   * Release reservation by token
   */
  async releaseReservationByToken(reservationToken: string): Promise<boolean> {
    return this.inventoryService.releaseReservationByToken(reservationToken);
  }
}
