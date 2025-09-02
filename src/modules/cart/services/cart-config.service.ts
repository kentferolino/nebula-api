import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Configuration for cart business rules
 */
export interface CartConfiguration {
  cartExpiryDays: number;
  defaultTaxRate: number;
  defaultShippingRate: number;
  sessionCacheTTL: number;
  maxItemsPerCart: number;
  maxQuantityPerItem: number;
  reservationTTLMinutes: number;
  abandonedCartThresholdHours: number;
  enableAutoMerge: boolean;
  enablePriceTracking: boolean;
  enableInventoryReservation: boolean;
}

/**
 * Service for managing cart configuration and business rules
 * Centralizes all configurable business logic parameters
 */
@Injectable()
export class CartConfigService {
  private readonly config: CartConfiguration;

  constructor(private readonly configService: ConfigService) {
    // Load configuration from environment variables with defaults
    this.config = {
      cartExpiryDays: this.configService.get<number>('CART_EXPIRY_DAYS', 7),
      defaultTaxRate: this.configService.get<number>('DEFAULT_TAX_RATE', 0.08),
      defaultShippingRate: this.configService.get<number>(
        'DEFAULT_SHIPPING_RATE',
        10,
      ),
      sessionCacheTTL: this.configService.get<number>(
        'SESSION_CACHE_TTL',
        604800,
      ), // 7 days in seconds
      maxItemsPerCart: this.configService.get<number>(
        'MAX_ITEMS_PER_CART',
        100,
      ),
      maxQuantityPerItem: this.configService.get<number>(
        'MAX_QUANTITY_PER_ITEM',
        999,
      ),
      reservationTTLMinutes: this.configService.get<number>(
        'RESERVATION_TTL_MINUTES',
        15,
      ),
      abandonedCartThresholdHours: this.configService.get<number>(
        'ABANDONED_CART_THRESHOLD_HOURS',
        24,
      ),
      enableAutoMerge: this.configService.get<boolean>(
        'ENABLE_CART_AUTO_MERGE',
        true,
      ),
      enablePriceTracking: this.configService.get<boolean>(
        'ENABLE_PRICE_TRACKING',
        true,
      ),
      enableInventoryReservation: this.configService.get<boolean>(
        'ENABLE_INVENTORY_RESERVATION',
        true,
      ),
    };
  }

  /**
   * Get a specific configuration value
   */
  get<K extends keyof CartConfiguration>(key: K): CartConfiguration[K] {
    return this.config[key];
  }

  /**
   * Get all configuration values
   */
  getAll(): Readonly<CartConfiguration> {
    return Object.freeze({ ...this.config });
  }

  /**
   * Check if a feature is enabled
   */
  isFeatureEnabled(
    feature: 'autoMerge' | 'priceTracking' | 'inventoryReservation',
  ): boolean {
    switch (feature) {
      case 'autoMerge':
        return this.config.enableAutoMerge;
      case 'priceTracking':
        return this.config.enablePriceTracking;
      case 'inventoryReservation':
        return this.config.enableInventoryReservation;
      default:
        return false;
    }
  }

  /**
   * Get cart expiry date from now
   */
  getCartExpiryDate(): Date {
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + this.config.cartExpiryDays);
    return expiryDate;
  }

  /**
   * Get reservation expiry time in seconds
   */
  getReservationTTLSeconds(): number {
    return this.config.reservationTTLMinutes * 60;
  }

  /**
   * Check if cart is abandoned based on threshold
   */
  isCartAbandoned(lastUpdated: Date): boolean {
    const hoursElapsed =
      (Date.now() - lastUpdated.getTime()) / (1000 * 60 * 60);
    return hoursElapsed > this.config.abandonedCartThresholdHours;
  }

  /**
   * Validate cart item quantity
   */
  validateItemQuantity(quantity: number): { valid: boolean; message?: string } {
    if (quantity <= 0) {
      return { valid: false, message: 'Quantity must be greater than 0' };
    }

    if (quantity > this.config.maxQuantityPerItem) {
      return {
        valid: false,
        message: `Quantity exceeds maximum of ${this.config.maxQuantityPerItem}`,
      };
    }

    return { valid: true };
  }

  /**
   * Validate cart size
   */
  validateCartSize(currentItems: number): { valid: boolean; message?: string } {
    if (currentItems >= this.config.maxItemsPerCart) {
      return {
        valid: false,
        message: `Cart cannot exceed ${this.config.maxItemsPerCart} items`,
      };
    }

    return { valid: true };
  }

  /**
   * Get configuration summary for logging/debugging
   */
  getConfigSummary(): string {
    return JSON.stringify(this.config, null, 2);
  }
}
