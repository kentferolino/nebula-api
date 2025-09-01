import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CacheModule } from '@nestjs/cache-manager';
import { Product } from './entities/product.entity';
import { Category } from './entities/category.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { InventoryItem } from './entities/inventory-item.entity';
import { ProductService } from './services/product.service';
import { CategoryService } from './services/category.service';
import { InventoryService } from './services/inventory.service';
import { TenantModule } from '../tenant/tenant.module';
import { CommonServicesModule } from '../../common/services/common-services.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Product,
      Category,
      ProductVariant,
      InventoryItem,
    ]),
    CommonServicesModule,
    TenantModule,
    CacheModule.register({
      ttl: 300, // 5 minutes default
      max: 100, // maximum number of items in cache
    }),
  ],
  providers: [ProductService, CategoryService, InventoryService],
  exports: [ProductService, CategoryService, InventoryService],
})
export class ProductModule {}
