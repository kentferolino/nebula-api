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
  private readonly DEFAULT_SHIPPING_RATE = 10.0; // $10 flat shipping

  /**
   * Calculate complete cart totals with optimized single-pass algorithm
   */
  async calculateCartTotals(cart: Cart): Promise<CartTotals> {
    if (!cart.items?.length) {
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

    // Single pass calculation for better performance
    const totals = cart.items.reduce(
      (acc, item) => {
        const itemSubtotal = this.roundToDecimal(
          item.priceAtAdded * item.quantity,
        );
        const itemTax = this.roundToDecimal(
          itemSubtotal * (item.taxRateAtAdded || this.DEFAULT_TAX_RATE),
        );
        const itemDiscount = this.roundToDecimal(
          itemSubtotal * (item.discountPercentage / 100),
        );

        return {
          subtotal: acc.subtotal + itemSubtotal,
          taxAmount: acc.taxAmount + itemTax,
          discountAmount: acc.discountAmount + itemDiscount,
          itemCount: acc.itemCount + item.quantity,
        };
      },
      { subtotal: 0, taxAmount: 0, discountAmount: 0, itemCount: 0 },
    );

    // Calculate shipping once based on business rules
    const shippingAmount = await this.calculateShipping(
      cart,
      cart.companyId as CompanyId,
    );

    const total = this.roundToDecimal(
      totals.subtotal +
        totals.taxAmount +
        shippingAmount -
        totals.discountAmount,
    );

    return {
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      shippingAmount,
      discountAmount: totals.discountAmount,
      total,
      currency: cart.currency || 'USD',
      itemCount: totals.itemCount,
    };
  }

  /**
   * Calculate individual cart item totals
   */
  calculateItemTotal(item: CartItem): CartItemCalculation {
    const price = item.priceAtAdded || 0;
    const quantity = item.quantity || 0;
    const subtotal = price * quantity;
    const taxAmount = subtotal * (item.taxRateAtAdded || this.DEFAULT_TAX_RATE);
    const discountAmount = subtotal * ((item.discountPercentage || 0) / 100);
    const total = subtotal + taxAmount - discountAmount;

    return {
      itemId: item.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: item.priceAtAdded,
      subtotal: this.roundToDecimal(subtotal),
      taxAmount: this.roundToDecimal(taxAmount),
      discountAmount: this.roundToDecimal(discountAmount),
      total: this.roundToDecimal(total),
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
          item.priceAtAdded > 0 ? (difference / item.priceAtAdded) * 100 : 0;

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
   * Round to decimal places for currency precision
   */
  private roundToDecimal(value: number, decimals = 4): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
  }
}
