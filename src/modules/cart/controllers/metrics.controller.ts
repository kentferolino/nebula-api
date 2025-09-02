import { Controller, Get, Header } from '@nestjs/common';
import { CartMetricsService } from '../services/cart-metrics.service';

/**
 * Metrics Controller for exposing Prometheus metrics
 */
@Controller('metrics')
export class MetricsController {
  constructor(private readonly cartMetricsService: CartMetricsService) {}

  /**
   * Expose metrics in Prometheus format
   */
  @Get()
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  async getMetrics(): Promise<string> {
    return await this.cartMetricsService.getMetrics();
  }

  /**
   * Get metrics as JSON for debugging
   */
  @Get('json')
  async getMetricsJson(): Promise<any> {
    return await this.cartMetricsService.getMetricsJson();
  }
}
