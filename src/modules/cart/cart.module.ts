import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Cart } from './entities/cart.entity';
import { CartItem } from './entities/cart-item.entity';
import { CartService } from './services/cart.service';
import { CartCalculationService } from './services/cart-calculation.service';
import { CartSessionService } from './services/cart-session.service';
import { CartInventoryService } from './services/cart-inventory.service';
import { CartEventService } from './services/cart-event.service';
import { CartCleanupService } from './services/cart-cleanup.service';
import { CartMetricsService } from './services/cart-metrics.service';
import { CartConfigService } from './services/cart-config.service';
import { CartAnalyticsService } from './services/cart-analytics.service';
import { CartResolver } from './resolvers/cart.resolver';
import { CartItemResolver } from './resolvers/cart-item.resolver';
import { CartDataLoader } from './resolvers/cart-data.loader';
import { MetricsController } from './controllers/metrics.controller';
import { ProductModule } from '../product/product.module';
import { CustomerModule } from '../customer/customer.module';
import { TenantModule } from '../tenant/tenant.module';
import { CommonServicesModule } from '../../common/services/common-services.module';
import { CacheModule } from '@nestjs/cache-manager';

@Module({
  imports: [
    TypeOrmModule.forFeature([Cart, CartItem]),
    CacheModule.register({
      ttl: 300, // 5 minutes default
      max: 1000, // Maximum number of items in cache
    }),
    CommonServicesModule,
    forwardRef(() => ProductModule),
    forwardRef(() => CustomerModule),
    TenantModule,
  ],
  controllers: [MetricsController],
  providers: [
    // Services
    CartService,
    CartCalculationService,
    CartSessionService,
    CartInventoryService,
    CartEventService,
    CartCleanupService,
    CartMetricsService,
    CartConfigService,
    CartAnalyticsService,

    // Resolvers
    CartResolver,
    CartItemResolver,
    CartDataLoader,
  ],
  exports: [
    CartService,
    CartCalculationService,
    CartSessionService,
    CartInventoryService,
    CartMetricsService,
    CartConfigService,
    CartAnalyticsService,
  ],
})
export class CartModule {}
