import CircuitBreaker from 'opossum';
import { Logger } from '@nestjs/common';

/**
 * Circuit Breaker options with sensible defaults
 */
export interface CircuitBreakerOptions extends CircuitBreaker.Options {
  name?: string;
  logLevel?: 'debug' | 'info' | 'warn' | 'error';
}

/**
 * Circuit Breaker decorator for protecting external service calls
 * Prevents cascading failures by failing fast when services are down
 */
export function CircuitBreakerProtected(options?: CircuitBreakerOptions) {
  const logger = new Logger('CircuitBreaker');

  return function (
    target: any,
    propertyName: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;
    const circuitName =
      options?.name || `${target.constructor.name}.${propertyName}`;

    // Default circuit breaker options
    const defaultOptions: CircuitBreaker.Options = {
      timeout: 3000, // 3 seconds timeout
      errorThresholdPercentage: 50, // Open circuit if 50% of requests fail
      resetTimeout: 30000, // Try to close circuit after 30 seconds
      volumeThreshold: 10, // Minimum number of requests before circuit can open
      ...options,
    };

    // Create circuit breaker instance
    const breaker = new CircuitBreaker(originalMethod, defaultOptions);

    // Event handlers for monitoring
    breaker.on('open', () => {
      logger.warn(`Circuit breaker OPENED for ${circuitName}`);
    });

    breaker.on('halfOpen', () => {
      logger.log(`Circuit breaker HALF-OPEN for ${circuitName}`);
    });

    breaker.on('close', () => {
      logger.log(`Circuit breaker CLOSED for ${circuitName}`);
    });

    breaker.on('timeout', () => {
      logger.error(`Circuit breaker TIMEOUT for ${circuitName}`);
    });

    breaker.on('reject', () => {
      if (options?.logLevel !== 'debug') {
        logger.warn(`Circuit breaker REJECTED request for ${circuitName}`);
      }
    });

    breaker.on('fallback', (result: any) => {
      logger.log(
        `Circuit breaker FALLBACK executed for ${circuitName}`,
        result,
      );
    });

    // Replace the original method with circuit breaker protected version
    descriptor.value = async function (...args: any[]) {
      try {
        // Bind the original method to the current instance
        originalMethod.bind(this);
        return await breaker.fire(...args);
      } catch (error: any) {
        // Re-throw the error with additional context
        if (error.code === 'EOPENBREAKER') {
          throw new Error(
            `Service temporarily unavailable: ${circuitName} circuit is open`,
          );
        }
        if (error.code === 'ETIMEDOUT') {
          throw new Error(
            `Service timeout: ${circuitName} took longer than ${defaultOptions.timeout}ms`,
          );
        }
        throw error;
      }
    };

    // Attach breaker instance for testing and monitoring
    descriptor.value.breaker = breaker;

    return descriptor;
  };
}

/**
 * Circuit Breaker with fallback function
 */
export function CircuitBreakerWithFallback(
  fallbackFn: (...args: any[]) => any,
  options?: CircuitBreakerOptions,
) {
  const logger = new Logger('CircuitBreaker');

  return function (
    target: any,
    propertyName: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;
    const circuitName =
      options?.name || `${target.constructor.name}.${propertyName}`;

    const defaultOptions: CircuitBreaker.Options = {
      timeout: 3000,
      errorThresholdPercentage: 50,
      resetTimeout: 30000,
      volumeThreshold: 10,
      ...options,
    };

    const breaker = new CircuitBreaker(originalMethod, defaultOptions);

    // Set fallback function
    breaker.fallback(fallbackFn);

    // Event handlers
    breaker.on('open', () => {
      logger.warn(`Circuit breaker OPENED for ${circuitName} (with fallback)`);
    });

    breaker.on('fallback', () => {
      logger.log(`Circuit breaker FALLBACK executed for ${circuitName}`);
    });

    descriptor.value = async function (...args: any[]) {
      originalMethod.bind(this);
      return await breaker.fire(...args);
    };

    descriptor.value.breaker = breaker;

    return descriptor;
  };
}

/**
 * Get circuit breaker stats for monitoring
 */
// eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
export function getCircuitBreakerStats(method: any): any | null {
  if (method?.breaker) {
    return method.breaker.stats;
  }
  return null;
}
