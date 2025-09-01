import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Cart, CartStatus } from '../entities/cart.entity';
import { CartEventService } from './cart-event.service';

@Injectable()
export class CartCleanupService {
  private readonly logger = new Logger(CartCleanupService.name);
  private readonly ABANDONED_THRESHOLD_HOURS = 24; // Mark as abandoned after 24 hours

  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    private readonly cartEventService: CartEventService,
  ) {}

  /**
   * Clean up expired carts daily at 2 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupExpiredCarts(): Promise<void> {
    this.logger.log('Starting expired cart cleanup');

    try {
      const now = new Date();
      const expiredCarts = await this.cartRepository.find({
        where: {
          status: CartStatus.ACTIVE,
          expiresAt: LessThan(now),
        },
      });

      for (const cart of expiredCarts) {
        cart.status = CartStatus.EXPIRED;
        await this.cartRepository.save(cart);
        await this.cartEventService.emitCartEvent(
          'cart.expired' as any,
          cart,
        );
      }

      this.logger.log(`Cleaned up ${expiredCarts.length} expired carts`);
    } catch (error) {
      this.logger.error('Failed to cleanup expired carts', error);
    }
  }

  /**
   * Process abandoned carts every 6 hours
   */
  @Cron(CronExpression.EVERY_6_HOURS)
  async processAbandonedCarts(): Promise<void> {
    this.logger.log('Processing abandoned carts');

    try {
      const abandonedThreshold = new Date();
      abandonedThreshold.setHours(
        abandonedThreshold.getHours() - this.ABANDONED_THRESHOLD_HOURS,
      );

      const abandonedCarts = await this.cartRepository.find({
        where: {
          status: CartStatus.ACTIVE,
          updatedAt: LessThan(abandonedThreshold),
        },
        relations: ['items'],
      });

      for (const cart of abandonedCarts) {
        if (cart.items && cart.items.length > 0) {
          cart.status = CartStatus.ABANDONED;
          await this.cartRepository.save(cart);
          await this.cartEventService.trackAbandonedCart(cart);
        }
      }

      this.logger.log(`Processed ${abandonedCarts.length} abandoned carts`);
    } catch (error) {
      this.logger.error('Failed to process abandoned carts', error);
    }
  }
}