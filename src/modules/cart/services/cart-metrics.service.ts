import { Injectable } from '@nestjs/common';
import { Counter, Histogram, Gauge, register } from 'prom-client';

/**
 * Cart Metrics Service for monitoring and observability
 * Tracks cart operations, performance, and business metrics
 */
@Injectable()
export class CartMetricsService {
  private readonly cartOperationCounter: Counter<string>;
  private readonly cartOperationDuration: Histogram<string>;
  private readonly cartValueHistogram: Histogram<string>;
  private readonly activeCartsGauge: Gauge<string>;
  private readonly cartItemsGauge: Gauge<string>;
  private readonly inventoryReservationCounter: Counter<string>;

  constructor() {
    // Operation counter for tracking success/failure rates
    this.cartOperationCounter = new Counter({
      name: 'cart_operations_total',
      help: 'Total number of cart operations',
      labelNames: ['operation', 'status', 'company_id'],
    });

    // Operation duration histogram for performance monitoring
    this.cartOperationDuration = new Histogram({
      name: 'cart_operation_duration_seconds',
      help: 'Duration of cart operations in seconds',
      labelNames: ['operation', 'company_id'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10],
    });

    // Cart value distribution
    this.cartValueHistogram = new Histogram({
      name: 'cart_value_usd',
      help: 'Cart value distribution in USD',
      labelNames: ['currency', 'company_id'],
      buckets: [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
    });

    // Active carts gauge
    this.activeCartsGauge = new Gauge({
      name: 'active_carts_count',
      help: 'Number of active carts',
      labelNames: ['company_id', 'status'],
    });

    // Cart items gauge
    this.cartItemsGauge = new Gauge({
      name: 'cart_items_count',
      help: 'Average number of items per cart',
      labelNames: ['company_id'],
    });

    // Inventory reservation tracking
    this.inventoryReservationCounter = new Counter({
      name: 'inventory_reservations_total',
      help: 'Total number of inventory reservation attempts',
      labelNames: ['status', 'product_id', 'company_id'],
    });

    // Register all metrics
    register.registerMetric(this.cartOperationCounter);
    register.registerMetric(this.cartOperationDuration);
    register.registerMetric(this.cartValueHistogram);
    register.registerMetric(this.activeCartsGauge);
    register.registerMetric(this.cartItemsGauge);
    register.registerMetric(this.inventoryReservationCounter);
  }

  /**
   * Record a cart operation
   */
  recordOperation(
    operation: string,
    status: 'success' | 'failure',
    companyId?: string,
  ): void {
    this.cartOperationCounter.inc({
      operation,
      status,
      company_id: companyId || 'unknown',
    });
  }

  /**
   * Record operation duration
   */
  recordDuration(
    operation: string,
    durationMs: number,
    companyId?: string,
  ): void {
    this.cartOperationDuration.observe(
      { operation, company_id: companyId || 'unknown' },
      durationMs / 1000, // Convert to seconds
    );
  }

  /**
   * Record cart value
   */
  recordCartValue(value: number, currency: string, companyId?: string): void {
    this.cartValueHistogram.observe(
      { currency, company_id: companyId || 'unknown' },
      value,
    );
  }

  /**
   * Update active carts count
   */
  updateActiveCartCount(
    count: number,
    status: string,
    companyId?: string,
  ): void {
    this.activeCartsGauge.set(
      { company_id: companyId || 'unknown', status },
      count,
    );
  }

  /**
   * Update average items per cart
   */
  updateAverageItemsPerCart(average: number, companyId?: string): void {
    this.cartItemsGauge.set({ company_id: companyId || 'unknown' }, average);
  }

  /**
   * Record inventory reservation attempt
   */
  recordInventoryReservation(
    status: 'success' | 'failure' | 'insufficient',
    productId: string,
    companyId?: string,
  ): void {
    this.inventoryReservationCounter.inc({
      status,
      product_id: productId,
      company_id: companyId || 'unknown',
    });
  }

  /**
   * Track operation with automatic timing
   */
  async trackOperation<T>(
    operation: string,
    companyId: string | undefined,
    fn: () => Promise<T>,
  ): Promise<T> {
    const startTime = Date.now();

    try {
      const result = await fn();
      const duration = Date.now() - startTime;

      this.recordOperation(operation, 'success', companyId);
      this.recordDuration(operation, duration, companyId);

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;

      this.recordOperation(operation, 'failure', companyId);
      this.recordDuration(operation, duration, companyId);

      throw error;
    }
  }

  /**
   * Get all metrics as JSON (for debugging/health checks)
   */
  async getMetricsJson(): Promise<any> {
    const metrics = await register.getMetricsAsJSON();
    return metrics;
  }

  /**
   * Get metrics in Prometheus format
   */
  async getMetrics(): Promise<string> {
    return await register.metrics();
  }

  /**
   * Reset all metrics (useful for testing)
   */
  resetMetrics(): void {
    register.resetMetrics();
  }
}
