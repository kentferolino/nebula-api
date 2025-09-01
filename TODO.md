# Shopping Cart Module - Technical Improvements TODO

## Priority 1: Critical Issues (Immediate Action Required)

### 1. Replace In-Memory Locking with Redis Distributed Locks
**Issue**: Current in-memory locks won't work across multiple server instances
**Impact**: High - Prevents horizontal scaling

**Implementation Plan**:
```typescript
// 1. Install Redis lock package
npm install redlock ioredis

// 2. Create RedisLockService in /src/common/services/redis-lock.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import Redlock from 'redlock';

@Injectable()
export class RedisLockService {
  private redlock: Redlock;

  constructor(@InjectRedis() private readonly redis: Redis) {
    this.redlock = new Redlock([redis], {
      retryCount: 10,
      retryDelay: 200,
      retryJitter: 200,
      driftFactor: 0.01,
    });
  }

  async acquireLock(resource: string, ttl = 5000): Promise<Redlock.Lock> {
    return this.redlock.acquire([`locks:${resource}`], ttl);
  }

  async releaseLock(lock: Redlock.Lock): Promise<void> {
    await lock.release();
  }
}

// 3. Update CartService.withCartLock method
private async withCartLock<T>(
  cartId: string,
  operation: () => Promise<T>,
): Promise<T> {
  const lock = await this.redisLockService.acquireLock(`cart:${cartId}`, 10000);
  try {
    return await operation();
  } finally {
    await this.redisLockService.releaseLock(lock);
  }
}
```

### 2. Fix Type Safety Issues in Resolvers
**Issue**: Multiple unsafe type assertions with `any`
**Impact**: High - Type safety violations can cause runtime errors

**Implementation Plan**:
```typescript
// 1. Create type guards in /src/modules/cart/guards/type-guards.ts
export interface AuthenticatedTenantContext extends ITenantContext {
  userId: UserId;
}

export function isAuthenticatedContext(
  context: ITenantContext
): context is AuthenticatedTenantContext {
  return 'userId' in context && typeof context.userId === 'string';
}

export interface CartInputWithId extends AddCartItemInput {
  cartId: string;
}

export function hasCartId(input: any): input is CartInputWithId {
  return typeof input?.cartId === 'string';
}

// 2. Update cart.resolver.ts to use type guards
@Query(() => Cart, { nullable: true })
async activeCart(
  @TenantContext() tenantContext: ITenantContext,
): Promise<Cart | null> {
  if (!isAuthenticatedContext(tenantContext)) {
    return null;
  }
  const customerId = tenantContext.userId;
  // ... rest of implementation
}

// 3. Create proper input DTOs with optional fields
@InputType()
export class AddCartItemInputWithContext extends AddCartItemInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  cartId?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  productVariantId?: string;
}
```

### 3. Fix Race Condition in Inventory Check and Reserve
**Issue**: Inventory check and reservation are not atomic operations
**Impact**: High - Can lead to overselling

**Implementation Plan**:
```typescript
// 1. Create atomic inventory reservation in InventoryService
async reserveInventoryAtomic(
  productId: string,
  quantity: number,
  reservationToken: string,
  ttlMinutes = 15
): Promise<boolean> {
  return this.dataSource.transaction(async (manager) => {
    // Lock inventory row for update
    const inventory = await manager.findOne(InventoryItem, {
      where: { productId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory not found');
    }

    const available = inventory.quantityAvailable - inventory.quantityReserved;
    if (available < quantity) {
      return false;
    }

    // Reserve inventory
    inventory.quantityReserved += quantity;
    await manager.save(InventoryItem, inventory);

    // Store reservation with TTL in Redis
    await this.redis.setex(
      `reservation:${reservationToken}`,
      ttlMinutes * 60,
      JSON.stringify({ productId, quantity })
    );

    return true;
  });
}

// 2. Update CartService.addToCart to use atomic reservation
const reservationToken = uuidv4();
const reserved = await this.inventoryService.reserveInventoryAtomic(
  input.productId,
  input.quantity,
  reservationToken
);

if (!reserved) {
  return {
    success: false,
    error: {
      code: 'INSUFFICIENT_INVENTORY',
      message: 'Product is out of stock',
    },
  };
}
```

## Priority 2: Performance Optimizations

### 4. Optimize Cart Calculations (Single-Pass Algorithm)
**Issue**: Multiple iterations over cart items for calculations
**Impact**: Medium - Performance degradation with large carts

**Implementation Plan**:
```typescript
// Update CartCalculationService.calculateCartTotals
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

  // Single pass calculation
  const totals = cart.items.reduce(
    (acc, item) => {
      const itemSubtotal = this.roundToDecimal(
        item.priceAtAdded * item.quantity
      );
      const itemTax = this.roundToDecimal(
        itemSubtotal * (item.taxRateAtAdded || this.DEFAULT_TAX_RATE)
      );
      const itemDiscount = this.roundToDecimal(
        itemSubtotal * (item.discountPercentage / 100)
      );

      return {
        subtotal: acc.subtotal + itemSubtotal,
        taxAmount: acc.taxAmount + itemTax,
        discountAmount: acc.discountAmount + itemDiscount,
        itemCount: acc.itemCount + item.quantity,
      };
    },
    { subtotal: 0, taxAmount: 0, discountAmount: 0, itemCount: 0 }
  );

  // Calculate shipping once based on business rules
  const shippingAmount = await this.calculateShipping(cart, cart.companyId);

  const total = this.roundToDecimal(
    totals.subtotal + totals.taxAmount + shippingAmount - totals.discountAmount
  );

  return {
    ...totals,
    shippingAmount,
    total,
    currency: cart.currency || 'USD',
  };
}
```

### 5. Fix Memory Leak in Operation Locks
**Issue**: Operation locks Map grows indefinitely
**Impact**: Medium - Memory leak in long-running processes

**Implementation Plan**:
```typescript
// 1. Create lock manager with cleanup
interface LockEntry {
  promise: Promise<any>;
  timestamp: number;
  timeoutId?: NodeJS.Timeout;
}

export class LockManager {
  private readonly locks = new Map<string, LockEntry>();
  private readonly LOCK_TIMEOUT = 5 * 60 * 1000; // 5 minutes
  private readonly CLEANUP_INTERVAL = 60 * 1000; // 1 minute
  private cleanupTimer?: NodeJS.Timer;

  constructor() {
    this.startCleanupTimer();
  }

  async acquireLock<T>(
    key: string,
    operation: () => Promise<T>
  ): Promise<T> {
    const existingLock = this.locks.get(key);
    if (existingLock) {
      await existingLock.promise;
    }

    const lockEntry: LockEntry = {
      promise: operation(),
      timestamp: Date.now(),
    };

    // Auto-cleanup after timeout
    lockEntry.timeoutId = setTimeout(() => {
      this.releaseLock(key);
    }, this.LOCK_TIMEOUT);

    this.locks.set(key, lockEntry);

    try {
      const result = await lockEntry.promise;
      this.releaseLock(key);
      return result;
    } catch (error) {
      this.releaseLock(key);
      throw error;
    }
  }

  private releaseLock(key: string): void {
    const lock = this.locks.get(key);
    if (lock) {
      if (lock.timeoutId) {
        clearTimeout(lock.timeoutId);
      }
      this.locks.delete(key);
    }
  }

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [key, lock] of this.locks.entries()) {
        if (now - lock.timestamp > this.LOCK_TIMEOUT) {
          this.releaseLock(key);
        }
      }
    }, this.CLEANUP_INTERVAL);
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    this.locks.clear();
  }
}
```

## Priority 3: Architecture Improvements

### 6. Implement Comprehensive Monitoring
**Issue**: Lack of observability for cart operations
**Impact**: Medium - Difficult to debug production issues

**Implementation Plan**:
```typescript
// 1. Install monitoring packages
npm install @nestjs/terminus prom-client

// 2. Create metrics service
import { Injectable } from '@nestjs/common';
import { Counter, Histogram, register } from 'prom-client';

@Injectable()
export class CartMetricsService {
  private readonly cartOperationCounter: Counter<string>;
  private readonly cartOperationDuration: Histogram<string>;
  private readonly cartValueHistogram: Histogram<string>;

  constructor() {
    this.cartOperationCounter = new Counter({
      name: 'cart_operations_total',
      help: 'Total number of cart operations',
      labelNames: ['operation', 'status'],
    });

    this.cartOperationDuration = new Histogram({
      name: 'cart_operation_duration_seconds',
      help: 'Duration of cart operations',
      labelNames: ['operation'],
      buckets: [0.1, 0.5, 1, 2, 5],
    });

    this.cartValueHistogram = new Histogram({
      name: 'cart_value_usd',
      help: 'Cart value distribution',
      labelNames: ['currency'],
      buckets: [10, 50, 100, 250, 500, 1000, 5000],
    });

    register.registerMetric(this.cartOperationCounter);
    register.registerMetric(this.cartOperationDuration);
    register.registerMetric(this.cartValueHistogram);
  }

  recordOperation(operation: string, status: 'success' | 'failure'): void {
    this.cartOperationCounter.inc({ operation, status });
  }

  recordDuration(operation: string, duration: number): void {
    this.cartOperationDuration.observe({ operation }, duration);
  }

  recordCartValue(value: number, currency: string): void {
    this.cartValueHistogram.observe({ currency }, value);
  }
}

// 3. Add metrics decorator
export function MetricsTracker(operation: string) {
  return function (
    target: any,
    propertyName: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const metricsService = this.metricsService;
      const startTime = Date.now();

      try {
        const result = await originalMethod.apply(this, args);
        metricsService.recordOperation(operation, 'success');
        metricsService.recordDuration(operation, (Date.now() - startTime) / 1000);
        return result;
      } catch (error) {
        metricsService.recordOperation(operation, 'failure');
        metricsService.recordDuration(operation, (Date.now() - startTime) / 1000);
        throw error;
      }
    };

    return descriptor;
  };
}
```

### 7. Make Business Rules Configurable
**Issue**: Hard-coded business values
**Impact**: Low - Requires code changes for business rule updates

**Implementation Plan**:
```typescript
// 1. Create configuration interface
export interface CartConfiguration {
  cartExpiryDays: number;
  defaultTaxRate: number;
  defaultShippingRate: number;
  sessionCacheTTL: number;
  maxItemsPerCart: number;
  maxQuantityPerItem: number;
  reservationTTLMinutes: number;
  abandonedCartThresholdHours: number;
}

// 2. Create configuration service
@Injectable()
export class CartConfigService {
  private config: CartConfiguration;

  constructor(private readonly configService: ConfigService) {
    this.config = {
      cartExpiryDays: this.configService.get('CART_EXPIRY_DAYS', 7),
      defaultTaxRate: this.configService.get('DEFAULT_TAX_RATE', 0.08),
      defaultShippingRate: this.configService.get('DEFAULT_SHIPPING_RATE', 10),
      sessionCacheTTL: this.configService.get('SESSION_CACHE_TTL', 604800),
      maxItemsPerCart: this.configService.get('MAX_ITEMS_PER_CART', 100),
      maxQuantityPerItem: this.configService.get('MAX_QUANTITY_PER_ITEM', 999),
      reservationTTLMinutes: this.configService.get('RESERVATION_TTL_MINUTES', 15),
      abandonedCartThresholdHours: this.configService.get('ABANDONED_CART_THRESHOLD_HOURS', 24),
    };
  }

  get<K extends keyof CartConfiguration>(key: K): CartConfiguration[K] {
    return this.config[key];
  }

  getAll(): CartConfiguration {
    return { ...this.config };
  }
}

// 3. Update services to use configuration
constructor(
  private readonly cartConfigService: CartConfigService,
  // ... other dependencies
) {}

async createCart(context: CartContext): Promise<Cart> {
  const expiresAt = new Date();
  expiresAt.setDate(
    expiresAt.getDate() + this.cartConfigService.get('cartExpiryDays')
  );
  // ... rest of implementation
}
```

### 8. Implement Circuit Breaker for External Services
**Issue**: No resilience pattern for external service failures
**Impact**: Medium - Can cause cascading failures

**Implementation Plan**:
```typescript
// 1. Install circuit breaker package
npm install opossum

// 2. Create circuit breaker decorator
import CircuitBreaker from 'opossum';

export function CircuitBreakerProtected(options?: CircuitBreaker.Options) {
  return function (
    target: any,
    propertyName: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const defaultOptions: CircuitBreaker.Options = {
      timeout: 3000,
      errorThresholdPercentage: 50,
      resetTimeout: 30000,
      ...options,
    };

    const breaker = new CircuitBreaker(originalMethod, defaultOptions);

    breaker.on('open', () => {
      console.warn(`Circuit breaker opened for ${propertyName}`);
    });

    breaker.on('halfOpen', () => {
      console.info(`Circuit breaker half-open for ${propertyName}`);
    });

    descriptor.value = function (...args: any[]) {
      return breaker.fire(...args);
    };

    return descriptor;
  };
}

// 3. Apply to external service calls
export class CartInventoryService {
  @CircuitBreakerProtected({
    timeout: 5000,
    errorThresholdPercentage: 60,
  })
  async checkAvailability(
    productId: ProductId,
    quantity: number,
    companyId: CompanyId
  ): Promise<{ available: boolean; availableQuantity: number }> {
    // ... implementation
  }
}
```

### 9. Add Cart Analytics Service
**Issue**: No business intelligence capabilities
**Impact**: Low - Missing insights for business decisions

**Implementation Plan**:
```typescript
// 1. Create analytics service
@Injectable()
export class CartAnalyticsService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async calculateAbandonmentRate(
    companyId: CompanyId,
    startDate: Date,
    endDate: Date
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

  async getAverageCartValue(
    companyId: CompanyId,
    period: 'day' | 'week' | 'month'
  ): Promise<number> {
    const query = this.cartRepository
      .createQueryBuilder('cart')
      .where('cart.companyId = :companyId', { companyId })
      .andWhere('cart.status = :status', { status: CartStatus.ACTIVE })
      .andWhere('cart.createdAt > :date', {
        date: this.getDateForPeriod(period),
      });

    const result = await query
      .select('AVG(cart.total)', 'avgValue')
      .getRawOne();

    return result?.avgValue || 0;
  }

  async predictAbandonmentProbability(cart: Cart): Promise<number> {
    // Simple heuristic-based prediction
    let probability = 0;

    // Time since creation
    const hoursSinceCreation = 
      (Date.now() - cart.createdAt.getTime()) / (1000 * 60 * 60);
    
    if (hoursSinceCreation > 24) probability += 0.3;
    if (hoursSinceCreation > 48) probability += 0.2;

    // Cart value
    if (cart.total > 500) probability -= 0.1;
    if (cart.total < 50) probability += 0.1;

    // Number of items
    if (cart.items.length === 1) probability += 0.15;
    if (cart.items.length > 5) probability -= 0.1;

    // Guest vs authenticated
    if (!cart.customerId) probability += 0.2;

    return Math.max(0, Math.min(1, probability));
  }

  async generateCartInsights(
    companyId: CompanyId
  ): Promise<CartInsights> {
    const [
      abandonmentRate,
      avgValue,
      topProducts,
      peakHours,
    ] = await Promise.all([
      this.calculateAbandonmentRate(
        companyId,
        subDays(new Date(), 30),
        new Date()
      ),
      this.getAverageCartValue(companyId, 'week'),
      this.getTopProductsInCarts(companyId, 10),
      this.getPeakCartCreationHours(companyId),
    ]);

    return {
      abandonmentRate,
      averageCartValue: avgValue,
      topProducts,
      peakHours,
      generatedAt: new Date(),
    };
  }
}
```

## Testing Requirements

### Unit Tests to Add
```typescript
// cart.service.spec.ts
describe('CartService', () => {
  describe('Concurrent Operations', () => {
    it('should handle concurrent additions to same cart', async () => {
      const cartId = 'test-cart-id';
      const operations = Array(10).fill(null).map((_, i) => 
        service.addToCart({
          cartId,
          productId: `product-${i}`,
          quantity: 1,
        })
      );
      
      const results = await Promise.all(operations);
      expect(results.every(r => r.success)).toBe(true);
    });

    it('should prevent race conditions in inventory reservation', async () => {
      // Test atomic reservation
    });
  });

  describe('Transaction Rollback', () => {
    it('should rollback cart creation on inventory failure', async () => {
      // Test transaction rollback
    });
  });
});
```

### Integration Tests to Add
```typescript
// cart.e2e-spec.ts
describe('Cart E2E', () => {
  describe('Cart Lifecycle', () => {
    it('should handle complete cart flow from creation to checkout', async () => {
      // 1. Create cart
      // 2. Add items
      // 3. Update quantities
      // 4. Apply discounts
      // 5. Reserve inventory
      // 6. Complete checkout
    });

    it('should merge guest cart on authentication', async () => {
      // Test cart merging
    });

    it('should handle cart expiry and cleanup', async () => {
      // Test scheduled cleanup
    });
  });
});
```

## Deployment Checklist

- [ ] Configure Redis for distributed locking
- [ ] Set up monitoring endpoints (/metrics, /health)
- [ ] Configure environment variables for business rules
- [ ] Set up log aggregation for cart operations
- [ ] Configure horizontal pod autoscaling
- [ ] Set up alerts for:
  - High cart abandonment rate (> 70%)
  - Failed inventory reservations
  - Circuit breaker open events
  - Lock timeout events
- [ ] Load test with expected traffic patterns
- [ ] Document API changes for frontend team

## Timeline

### Week 1
- Implement distributed locking (Priority 1.1)
- Fix type safety issues (Priority 1.2)
- Fix inventory race conditions (Priority 1.3)

### Week 2
- Optimize calculations (Priority 2.4)
- Fix memory leaks (Priority 2.5)
- Add monitoring (Priority 3.6)

### Week 3
- Make configurations external (Priority 3.7)
- Implement circuit breakers (Priority 3.8)
- Add analytics service (Priority 3.9)

### Week 4
- Complete testing suite
- Performance testing
- Documentation
- Deployment preparation

## Success Metrics

- Cart operation success rate > 99.5%
- Average cart operation latency < 200ms
- Cart abandonment rate < 65%
- Zero race condition incidents
- Memory usage stable over 7 days
- Support for 10,000 concurrent carts
- Horizontal scaling to 10 instances

## Notes

- All changes should maintain backward compatibility
- Each improvement should include unit tests
- Performance benchmarks before and after each optimization
- Document all configuration changes
- Update API documentation for any schema changes