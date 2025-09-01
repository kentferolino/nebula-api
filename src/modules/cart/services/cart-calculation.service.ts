import { Injectable } from '@nestjs/common';
import { Cart } from '../entities/cart.entity';
import { CartItem } from '../entities/cart-item.entity';
import {
  CartTotals,
  CartItemCalculation,
  PriceChangeNotification,
} from '../interfaces/cart-calculation.interface';
import { CompanyId, ProductId } from '../../../common/types/branded-types';

@Injectable()
export class CartCalculationService {
  private readonly DEFAULT_TAX_RATE = 0.08; // 8% default tax rate
  private readonly DEFAULT_SHIPPING_RATE = 10; // $10 flat shipping

  /**
   * Calculate complete cart totals
   */
  async calculateCartTotals(cart: Cart): Promise<CartTotals> {
    if (!cart.items || cart.items.length === 0) {
      return {
        subtotal: 0,
        taxAmount: 0,
        shippingAmount: 0,
        discountAmount: 0,
        total: 0,
        currency: cart.currency || 'USD',
        itemCount: 0,
      };
    }

    // Calculate subtotal
    const subtotal = cart.items.reduce((sum, item) => {
      return sum + item.priceAtAdded * item.quantity;
    }, 0);

    // Calculate tax
    const taxAmount = cart.items.reduce((sum, item) => {
      const itemSubtotal = item.priceAtAdded * item.quantity;
      const itemTax = itemSubtotal * (item.taxRateAtAdded || this.DEFAULT_TAX_RATE);
      return sum + itemTax;
    }, 0);

    // Calculate shipping (simplified - flat rate)
    const shippingAmount = cart.items.length > 0 ? this.DEFAULT_SHIPPING_RATE : 0;

    // Calculate discounts
    const discountAmount = cart.items.reduce((sum, item) => {
      const itemSubtotal = item.priceAtAdded * item.quantity;
      const itemDiscount = itemSubtotal * (item.discountPercentage / 100);
      return sum + itemDiscount;
    }, 0);

    // Calculate total
    const total = subtotal + taxAmount + shippingAmount - discountAmount;

    return {
      subtotal: this.roundToFourDecimals(subtotal),
      taxAmount: this.roundToFourDecimals(taxAmount),
      shippingAmount: this.roundToFourDecimals(shippingAmount),
      discountAmount: this.roundToFourDecimals(discountAmount),
      total: this.roundToFourDecimals(total),
      currency: cart.currency || 'USD',
      itemCount: cart.items.reduce((sum, item) => sum + item.quantity, 0),
    };
  }

  /**
   * Calculate individual cart item totals
   */
  calculateItemTotal(item: CartItem): CartItemCalculation {
    const subtotal = item.priceAtAdded * item.quantity;
    const taxAmount = subtotal * (item.taxRateAtAdded || this.DEFAULT_TAX_RATE);
    const discountAmount = subtotal * (item.discountPercentage / 100);
    const total = subtotal + taxAmount - discountAmount;

    return {
      itemId: item.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: item.priceAtAdded,
      subtotal: this.roundToFourDecimals(subtotal),
      taxAmount: this.roundToFourDecimals(taxAmount),
      discountAmount: this.roundToFourDecimals(discountAmount),
      total: this.roundToFourDecimals(total),
    };
  }

  /**
   * Get tax rate for a product
   */
  async getProductTaxRate(
    _productId: ProductId,
    _companyId: CompanyId,
  ): Promise<number> {
    // TODO: Implement actual tax calculation based on product category and location
    // For now, return default tax rate
    return this.DEFAULT_TAX_RATE;
  }

  /**
   * Calculate shipping cost
   */
  async calculateShipping(cart: Cart, _companyId: CompanyId): Promise<number> {
    // TODO: Implement actual shipping calculation based on:
    // - Total weight
    // - Dimensions
    // - Shipping address
    // - Shipping method
    // For now, return flat rate
    if (!cart.items || cart.items.length === 0) {
      return 0;
    }
    return this.DEFAULT_SHIPPING_RATE;
  }

  /**
   * Get price change notifications
   */
  getPriceChanges(cart: Cart): PriceChangeNotification[] {
    const notifications: PriceChangeNotification[] = [];

    for (const item of cart.items) {
      if (item.priceChanged && item.currentPrice) {
        const difference = item.currentPrice - item.priceAtAdded;
        const percentageChange = 
          item.priceAtAdded > 0 
            ? (difference / item.priceAtAdded) * 100 
            : 0;

        notifications.push({
          itemId: item.id,
          productId: item.productId,
          productName: item.product?.name || 'Unknown Product',
          oldPrice: item.priceAtAdded,
          newPrice: item.currentPrice,
          difference,
          percentageChange,
        });
      }
    }

    return notifications;
  }

  /**
   * Round to 4 decimal places for currency precision
   */
  private roundToFourDecimals(value: number): number {
    return Math.round(value * 10000) / 10000;
  }
}