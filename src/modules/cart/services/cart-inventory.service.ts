import { Injectable } from '@nestjs/common';
import { InventoryService } from '../../product/services/inventory.service';
import { Cart } from '../entities/cart.entity';
import { CartInventoryValidation } from '../interfaces/cart-operation.interface';
import { ProductId, CompanyId } from '../../../common/types/branded-types';

@Injectable()
export class CartInventoryService {
  constructor(
    private readonly inventoryService: InventoryService,
  ) {}

  /**
   * Check if product quantity is available
   */
  async checkAvailability(
    productId: ProductId,
    quantity: number,
    _companyId: CompanyId,
  ): Promise<{ available: boolean; availableQuantity: number }> {
    const inventory = await this.inventoryService.getInventoryByProduct(
      productId,
    );

    if (!inventory) {
      return { available: false, availableQuantity: 0 };
    }

    const actualAvailable = inventory.quantityAvailable - inventory.quantityReserved;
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
   * Reserve inventory for checkout
   */
  async reserveCartInventory(
    cart: Cart,
    _reservationMinutes = 15,
  ): Promise<string> {
    const reservationToken = this.generateReservationToken();

    // Reserve each item's inventory
    await Promise.all(
      cart.items.map(async (item) => {
        // Find inventory item for product
        const inventory = await this.inventoryService.getInventoryByProduct(
          item.productId,
        );
        if (inventory) {
          await this.inventoryService.reserveStock(
            inventory.id,
            item.quantity,
          );
        }
      }),
    );

    return reservationToken;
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
    return `res_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}