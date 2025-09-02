import { CartMetricsService } from '../services/cart-metrics.service';

/**
 * Decorator to automatically track metrics for cart operations
 * Tracks operation duration and success/failure status
 */
export function MetricsTracker(operation: string) {
  return function (
    _target: any,
    _propertyName: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (this: any, ...args: any[]) {
      // Access the metrics service from the instance
      const metricsService: CartMetricsService = this.cartMetricsService;

      if (!metricsService) {
        // If metrics service is not available, just execute the original method
        return await originalMethod.apply(this, args);
      }

      const startTime = Date.now();

      // Try to extract company ID from context or arguments
      let companyId: string | undefined;

      // Check if first argument has companyId
      if (args[0]?.companyId) {
        companyId = args[0].companyId;
      }
      // Check if this instance has tenant context
      else if (this.tenantContextService) {
        try {
          const context = this.tenantContextService.getContext();
          companyId = context?.companyId;
        } catch {
          // Ignore if context is not available
        }
      }

      try {
        const result = await originalMethod.apply(this, args);
        const duration = Date.now() - startTime;

        metricsService.recordOperation(operation, 'success', companyId);
        metricsService.recordDuration(operation, duration, companyId);

        // If result has a cart with total, record the value
        if (result?.cart?.total && result?.cart?.currency) {
          metricsService.recordCartValue(
            result.cart.total,
            result.cart.currency,
            companyId,
          );
        }

        return result;
      } catch (error) {
        const duration = Date.now() - startTime;

        metricsService.recordOperation(operation, 'failure', companyId);
        metricsService.recordDuration(operation, duration, companyId);

        throw error;
      }
    };

    return descriptor;
  };
}
