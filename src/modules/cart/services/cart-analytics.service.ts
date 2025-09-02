import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThan } from 'typeorm';
import { Cart, CartStatus } from '../entities/cart.entity';
import { CartItem } from '../entities/cart-item.entity';
import { CompanyId } from '../../../common/types/branded-types';
import { subDays, subHours } from 'date-fns';

/**
 * Cart insights data structure
 */
export interface CartInsights {
  abandonmentRate: number;
  averageCartValue: number;
  topProducts: Array<{
    productId: string;
    productName?: string;
    frequency: number;
    totalQuantity: number;
  }>;
  peakHours: Array<{
    hour: number;
    cartCount: number;
  }>;
  conversionRate?: number;
  averageItemsPerCart: number;
  generatedAt: Date;
}

/**
 * Abandonment prediction result
 */
export interface AbandonmentPrediction {
  cartId: string;
  probability: number;
  riskLevel: 'low' | 'medium' | 'high';
  factors: string[];
}

/**
 * Cart Analytics Service for business intelligence and insights
 * Provides analytics, predictions, and business metrics for cart operations
 */
@Injectable()
export class CartAnalyticsService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepository: Repository<CartItem>,
  ) {}

  /**
   * Calculate cart abandonment rate for a given period
   */
  async calculateAbandonmentRate(
    companyId: CompanyId,
    startDate: Date,
    endDate: Date,
  ): Promise<number> {
    const [abandoned, total] = await Promise.all([
      this.cartRepository.count({
        where: {
          companyId,
          status: CartStatus.ABANDONED,
          createdAt: Between(startDate, endDate),
        },
      }),
      this.cartRepository.count({
        where: {
          companyId,
          createdAt: Between(startDate, endDate),
        },
      }),
    ]);

    return total > 0 ? (abandoned / total) * 100 : 0;
  }

  /**
   * Get average cart value for a specific period
   */
  async getAverageCartValue(
    companyId: CompanyId,
    period: 'day' | 'week' | 'month' = 'week',
  ): Promise<number> {
    const startDate = this.getDateForPeriod(period);

    const result = await this.cartRepository
      .createQueryBuilder('cart')
      .where('cart.companyId = :companyId', { companyId })
      .andWhere('cart.status = :status', { status: CartStatus.ACTIVE })
      .andWhere('cart.createdAt > :startDate', { startDate })
      .select('AVG(cart.total)', 'avgValue')
      .getRawOne();

    return parseFloat(result?.avgValue || '0');
  }

  /**
   * Get top products in carts
   */
  async getTopProductsInCarts(
    companyId: CompanyId,
    limit = 10,
  ): Promise<
    Array<{ productId: string; frequency: number; totalQuantity: number }>
  > {
    const result = await this.cartItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.cart', 'cart')
      .where('cart.companyId = :companyId', { companyId })
      .andWhere('cart.status IN (:...statuses)', {
        statuses: [CartStatus.ACTIVE, CartStatus.CONVERTED],
      })
      .groupBy('item.productId')
      .select('item.productId', 'productId')
      .addSelect('COUNT(DISTINCT cart.id)', 'frequency')
      .addSelect('SUM(item.quantity)', 'totalQuantity')
      .orderBy('frequency', 'DESC')
      .limit(limit)
      .getRawMany();

    return result.map((r) => ({
      productId: r.productId,
      frequency: parseInt(r.frequency, 10),
      totalQuantity: parseInt(r.totalQuantity, 10),
    }));
  }

  /**
   * Get peak cart creation hours
   */
  async getPeakCartCreationHours(
    companyId: CompanyId,
    days = 30,
  ): Promise<Array<{ hour: number; cartCount: number }>> {
    const startDate = subDays(new Date(), days);

    const result = await this.cartRepository
      .createQueryBuilder('cart')
      .where('cart.companyId = :companyId', { companyId })
      .andWhere('cart.createdAt > :startDate', { startDate })
      .select('EXTRACT(HOUR FROM cart.createdAt)', 'hour')
      .addSelect('COUNT(*)', 'cartCount')
      .groupBy('hour')
      .orderBy('hour', 'ASC')
      .getRawMany();

    return result.map((r) => ({
      hour: parseInt(r.hour, 10),
      cartCount: parseInt(r.cartCount, 10),
    }));
  }

  /**
   * Calculate conversion rate (completed carts / created carts)
   */
  async calculateConversionRate(
    companyId: CompanyId,
    startDate: Date,
    endDate: Date,
  ): Promise<number> {
    const [completed, total] = await Promise.all([
      this.cartRepository.count({
        where: {
          companyId,
          status: CartStatus.CONVERTED,
          createdAt: Between(startDate, endDate),
        },
      }),
      this.cartRepository.count({
        where: {
          companyId,
          createdAt: Between(startDate, endDate),
        },
      }),
    ]);

    return total > 0 ? (completed / total) * 100 : 0;
  }

  /**
   * Get average items per cart
   */
  async getAverageItemsPerCart(companyId: CompanyId): Promise<number> {
    const result = await this.cartRepository
      .createQueryBuilder('cart')
      .leftJoin('cart.items', 'items')
      .where('cart.companyId = :companyId', { companyId })
      .andWhere('cart.status = :status', { status: CartStatus.ACTIVE })
      .select('AVG(cart.itemCount)', 'avgItems')
      .getRawOne();

    return parseFloat(result?.avgItems || '0');
  }

  /**
   * Predict cart abandonment probability using heuristics
   */
  async predictAbandonmentProbability(
    cart: Cart,
  ): Promise<AbandonmentPrediction> {
    const factors: string[] = [];
    let probability = 0;

    // Time since creation
    const hoursSinceCreation =
      (Date.now() - cart.createdAt.getTime()) / (1000 * 60 * 60);

    if (hoursSinceCreation > 24) {
      probability += 0.3;
      factors.push('Cart older than 24 hours');
    }
    if (hoursSinceCreation > 48) {
      probability += 0.2;
      factors.push('Cart older than 48 hours');
    }
    if (hoursSinceCreation > 72) {
      probability += 0.15;
      factors.push('Cart older than 72 hours');
    }

    // Cart value analysis
    if (cart.total > 500) {
      probability -= 0.1;
      factors.push('High-value cart (>$500)');
    } else if (cart.total < 50) {
      probability += 0.1;
      factors.push('Low-value cart (<$50)');
    }

    // Number of items
    if (cart.items?.length === 1) {
      probability += 0.15;
      factors.push('Single item in cart');
    } else if (cart.items?.length > 5) {
      probability -= 0.1;
      factors.push('Multiple items (>5) in cart');
    }

    // Guest vs authenticated
    if (!cart.customerId) {
      probability += 0.2;
      factors.push('Guest user cart');
    } else {
      factors.push('Authenticated user cart');
    }

    // Time since last update
    const hoursSinceUpdate =
      (Date.now() - cart.updatedAt.getTime()) / (1000 * 60 * 60);
    if (hoursSinceUpdate > 12) {
      probability += 0.1;
      factors.push('No activity for 12+ hours');
    }

    // Normalize probability
    probability = Math.max(0, Math.min(1, probability));

    // Determine risk level
    let riskLevel: 'low' | 'medium' | 'high';
    if (probability < 0.3) {
      riskLevel = 'low';
    } else if (probability < 0.6) {
      riskLevel = 'medium';
    } else {
      riskLevel = 'high';
    }

    return {
      cartId: cart.id,
      probability,
      riskLevel,
      factors,
    };
  }

  /**
   * Generate comprehensive cart insights
   */
  async generateCartInsights(companyId: CompanyId): Promise<CartInsights> {
    const thirtyDaysAgo = subDays(new Date(), 30);
    const now = new Date();

    const [
      abandonmentRate,
      avgValue,
      topProducts,
      peakHours,
      conversionRate,
      avgItemsPerCart,
    ] = await Promise.all([
      this.calculateAbandonmentRate(companyId, thirtyDaysAgo, now),
      this.getAverageCartValue(companyId, 'week'),
      this.getTopProductsInCarts(companyId, 10),
      this.getPeakCartCreationHours(companyId),
      this.calculateConversionRate(companyId, thirtyDaysAgo, now),
      this.getAverageItemsPerCart(companyId),
    ]);

    return {
      abandonmentRate,
      averageCartValue: avgValue,
      topProducts,
      peakHours,
      conversionRate,
      averageItemsPerCart: avgItemsPerCart,
      generatedAt: new Date(),
    };
  }

  /**
   * Get carts at risk of abandonment
   */
  async getCartsAtRisk(
    companyId: CompanyId,
    limit = 20,
  ): Promise<AbandonmentPrediction[]> {
    // Find active carts that haven't been updated recently
    const carts = await this.cartRepository.find({
      where: {
        companyId,
        status: CartStatus.ACTIVE,
        updatedAt: MoreThan(subHours(new Date(), 6)), // Active in last 6 hours
      },
      relations: ['items'],
      order: {
        updatedAt: 'ASC',
      },
      take: limit,
    });

    const predictions = await Promise.all(
      carts.map((cart) => this.predictAbandonmentProbability(cart)),
    );

    // Sort by probability (highest risk first)
    return predictions.sort((a, b) => b.probability - a.probability);
  }

  /**
   * Get revenue lost to abandoned carts
   */
  async getAbandonedCartRevenue(
    companyId: CompanyId,
    startDate: Date,
    endDate: Date,
  ): Promise<number> {
    const result = await this.cartRepository
      .createQueryBuilder('cart')
      .where('cart.companyId = :companyId', { companyId })
      .andWhere('cart.status = :status', { status: CartStatus.ABANDONED })
      .andWhere('cart.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .select('SUM(cart.total)', 'totalRevenue')
      .getRawOne();

    return parseFloat(result?.totalRevenue || '0');
  }

  /**
   * Get date based on period
   */
  private getDateForPeriod(period: 'day' | 'week' | 'month'): Date {
    const now = new Date();
    switch (period) {
      case 'day':
        return subDays(now, 1);
      case 'week':
        return subDays(now, 7);
      case 'month':
        return subDays(now, 30);
      default:
        return subDays(now, 7);
    }
  }

  /**
   * Export analytics data for reporting
   */
  async exportAnalytics(
    companyId: CompanyId,
    format: 'json' | 'csv' = 'json',
  ): Promise<string> {
    const insights = await this.generateCartInsights(companyId);

    if (format === 'json') {
      return JSON.stringify(insights, null, 2);
    }

    // CSV format
    const csv: string[] = ['Metric,Value'];
    csv.push(`Abandonment Rate,${insights.abandonmentRate.toFixed(2)}%`);
    csv.push(`Average Cart Value,$${insights.averageCartValue.toFixed(2)}`);
    csv.push(`Conversion Rate,${insights.conversionRate?.toFixed(2)}%`);
    csv.push(
      `Average Items Per Cart,${insights.averageItemsPerCart.toFixed(1)}`,
    );

    return csv.join('\n');
  }
}
