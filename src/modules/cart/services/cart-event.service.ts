import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cart } from '../entities/cart.entity';
import {
  CartEventType,
  CartEventPayload,
} from '../interfaces/cart-operation.interface';

@Injectable()
export class CartEventService {
  private readonly logger = new Logger(CartEventService.name);

  constructor(private readonly eventEmitter: EventEmitter2) {}

  /**
   * Emit cart event for tracking and analytics
   */
  async emitCartEvent(
    eventType: CartEventType,
    cart: Cart,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const payload: CartEventPayload = {
      cartId: cart.id,
      customerId: cart.customerId,
      sessionId: cart.sessionId,
      companyId: cart.companyId,
      eventType,
      timestamp: new Date(),
      metadata: {
        ...metadata,
        itemCount: cart.items?.length || 0,
        cartTotal: cart.total,
        currency: cart.currency,
      },
    };

    try {
      this.eventEmitter.emit(eventType, payload);
      this.logger.debug(`Cart event emitted: ${eventType}`, {
        cartId: cart.id,
        customerId: cart.customerId,
      });
    } catch (error) {
      this.logger.error(`Failed to emit cart event: ${eventType}`, {
        error: error instanceof Error ? error.message : String(error),
        cartId: cart.id,
      });
    }
  }

  /**
   * Track abandoned cart
   */
  async trackAbandonedCart(cart: Cart): Promise<void> {
    await this.emitCartEvent(CartEventType.CART_ABANDONED, cart, {
      abandonedAt: new Date(),
      lastActivity: cart.updatedAt,
      daysSinceLastActivity: Math.floor(
        (Date.now() - cart.updatedAt.getTime()) / (1000 * 60 * 60 * 24),
      ),
    });
  }

  /**
   * Track cart recovery
   */
  async trackCartRecovery(cart: Cart): Promise<void> {
    await this.emitCartEvent(CartEventType.CART_RECOVERED, cart, {
      recoveredAt: new Date(),
    });
  }
}
