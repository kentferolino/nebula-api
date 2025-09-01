import { Injectable, Inject, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Cart } from '../entities/cart.entity';
import { CompanyId } from '../../../common/types/branded-types';

@Injectable()
export class CartSessionService {
  private readonly logger = new Logger(CartSessionService.name);
  private readonly SESSION_CART_TTL = 604800; // 7 days in seconds

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  /**
   * Get session cart from cache
   */
  async getSessionCart(
    sessionId: string,
    companyId: CompanyId,
  ): Promise<Cart | null> {
    const cacheKey = this.getSessionCacheKey(sessionId, companyId);

    try {
      const cached = await this.cacheManager.get<string>(cacheKey);
      if (cached) {
        return this.deserializeCart(cached);
      }
    } catch (error) {
      this.logger.warn('Failed to get session cart from cache', {
        sessionId,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return null;
  }

  /**
   * Store session cart in cache
   */
  async setSessionCart(
    sessionId: string,
    companyId: CompanyId,
    cart: Cart,
    ttl?: number,
  ): Promise<void> {
    const cacheKey = this.getSessionCacheKey(sessionId, companyId);
    const serialized = this.serializeCart(cart);

    try {
      await this.cacheManager.set(
        cacheKey,
        serialized,
        (ttl || this.SESSION_CART_TTL) * 1000, // Convert to milliseconds
      );
    } catch (error) {
      this.logger.error('Failed to set session cart in cache', {
        sessionId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Delete session cart from cache
   */
  async deleteSessionCart(
    sessionId: string,
    companyId: CompanyId,
  ): Promise<void> {
    const cacheKey = this.getSessionCacheKey(sessionId, companyId);

    try {
      await this.cacheManager.del(cacheKey);
    } catch (error) {
      this.logger.warn('Failed to delete session cart from cache', {
        sessionId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Generate cache key for session cart
   */
  private getSessionCacheKey(sessionId: string, companyId: CompanyId): string {
    return `cart:session:${companyId}:${sessionId}`;
  }

  /**
   * Serialize cart for caching
   */
  private serializeCart(cart: Cart): string {
    return JSON.stringify({
      id: cart.id,
      companyId: cart.companyId,
      organizationId: cart.organizationId,
      sessionId: cart.sessionId,
      customerId: cart.customerId,
      status: cart.status,
      items: cart.items?.map((item) => ({
        id: item.id,
        productId: item.productId,
        productVariantId: item.productVariantId,
        quantity: item.quantity,
        priceAtAdded: item.priceAtAdded,
        currentPrice: item.currentPrice,
        taxRateAtAdded: item.taxRateAtAdded,
        discountPercentage: item.discountPercentage,
        priceChanged: item.priceChanged,
        isAvailable: item.isAvailable,
      })),
      subtotal: cart.subtotal,
      taxAmount: cart.taxAmount,
      shippingAmount: cart.shippingAmount,
      discountAmount: cart.discountAmount,
      total: cart.total,
      currency: cart.currency,
      expiresAt: cart.expiresAt,
      version: cart.version,
      createdAt: cart.createdAt,
      updatedAt: cart.updatedAt,
    });
  }

  /**
   * Deserialize cart from cache
   */
  private deserializeCart(data: string): Cart {
    const parsed = JSON.parse(data);
    const cart = new Cart();

    Object.assign(cart, {
      ...parsed,
      expiresAt: new Date(parsed.expiresAt),
      createdAt: new Date(parsed.createdAt),
      updatedAt: new Date(parsed.updatedAt),
    });

    return cart;
  }
}
