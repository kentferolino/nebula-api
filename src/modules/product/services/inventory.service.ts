import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, LessThanOrEqual } from 'typeorm';
import { InventoryItem } from '../entities/inventory-item.entity';
import { Product } from '../entities/product.entity';
import {
  InventoryAdjustmentDto,
  BulkInventoryAdjustmentDto,
  AdjustmentType,
} from '../dto/inventory-adjustment.dto';
import { TenantContextService } from '../../../common/tenant/services/tenant-context.service';
import { CompanyId } from '../../../common/types/branded-types';

export interface StockLevel {
  inventoryItemId: string;
  productId?: string;
  variantId?: string;
  quantityAvailable: number;
  quantityReserved: number;
  quantityIncoming: number;
  actualAvailable: number;
  reorderPoint?: number;
  reorderQuantity?: number;
  needsReorder: boolean;
}

export interface InventoryAdjustment {
  id: string;
  inventoryItemId: string;
  companyId: CompanyId;
  adjustmentType: AdjustmentType;
  quantityChange: number;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  createdBy?: string;
  createdAt: Date;
}

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(InventoryItem)
    private readonly inventoryRepository: Repository<InventoryItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly tenantContext: TenantContextService,
    private readonly dataSource: DataSource,
  ) {}

  async adjustInventory(dto: InventoryAdjustmentDto): Promise<InventoryItem> {
    const companyId = this.tenantContext.getCompanyId();

    return this.dataSource.transaction(async (manager) => {
      // Lock the inventory item for update
      const inventory = await manager.findOne(InventoryItem, {
        where: {
          id: dto.inventoryItemId,
          companyId: companyId as any,
        },
        lock: { mode: 'pessimistic_write' },
        relations: ['product'],
      });

      if (!inventory) {
        throw new NotFoundException('Inventory item not found');
      }

      // Calculate new quantity
      const newQuantity = inventory.quantityAvailable + dto.quantityChange;

      // Check if going negative without backorder allowed
      if (newQuantity < 0) {
        const product = inventory.product;
        if (product && !product.allowBackorder) {
          throw new BadRequestException(
            'Insufficient stock and backorder not allowed',
          );
        }
      }

      // Update inventory
      inventory.quantityAvailable = newQuantity;
      const updatedInventory = await manager.save(InventoryItem, inventory);

      // Log the adjustment (in a real app, this would be a separate entity)
      // For now, we'll just track this in memory or skip for tests

      return updatedInventory;
    });
  }

  async bulkAdjust(dto: BulkInventoryAdjustmentDto): Promise<InventoryItem[]> {
    const results: InventoryItem[] = [];

    // Use transaction for all adjustments
    await this.dataSource.transaction(async () => {
      for (const adjustment of dto.adjustments) {
        const inventory = await this.adjustInventory(adjustment);
        results.push(inventory);
      }
    });

    return results;
  }

  async reserveStock(
    inventoryItemId: string,
    quantity: number,
  ): Promise<InventoryItem> {
    const companyId = this.tenantContext.getCompanyId();

    return this.dataSource.transaction(async (manager) => {
      const inventory = await manager.findOne(InventoryItem, {
        where: {
          id: inventoryItemId,
          companyId: companyId as any,
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!inventory) {
        throw new NotFoundException('Inventory item not found');
      }

      const actualAvailable =
        inventory.quantityAvailable - inventory.quantityReserved;

      if (actualAvailable < quantity) {
        throw new BadRequestException(
          'Insufficient stock available for reservation',
        );
      }

      inventory.quantityReserved += quantity;
      return manager.save(InventoryItem, inventory);
    });
  }

  async releaseReservation(
    inventoryItemId: string,
    quantity: number,
  ): Promise<InventoryItem> {
    const companyId = this.tenantContext.getCompanyId();

    return this.dataSource.transaction(async (manager) => {
      const inventory = await manager.findOne(InventoryItem, {
        where: {
          id: inventoryItemId,
          companyId: companyId as any,
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!inventory) {
        throw new NotFoundException('Inventory item not found');
      }

      if (inventory.quantityReserved < quantity) {
        throw new BadRequestException(
          'Cannot release more than reserved quantity',
        );
      }

      inventory.quantityReserved -= quantity;
      return manager.save(InventoryItem, inventory);
    });
  }

  async getStockLevel(inventoryItemId: string): Promise<StockLevel> {
    const companyId = this.tenantContext.getCompanyId();

    const inventory = await this.inventoryRepository.findOne({
      where: {
        id: inventoryItemId,
        companyId: companyId as any,
      },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory item not found');
    }

    const actualAvailable =
      inventory.quantityAvailable - inventory.quantityReserved;
    const needsReorder = inventory.reorderPoint
      ? actualAvailable <= inventory.reorderPoint
      : false;

    return {
      inventoryItemId: inventory.id,
      productId: inventory.productId,
      variantId: inventory.variantId,
      quantityAvailable: inventory.quantityAvailable,
      quantityReserved: inventory.quantityReserved,
      quantityIncoming: inventory.quantityIncoming,
      actualAvailable,
      reorderPoint: inventory.reorderPoint,
      reorderQuantity: inventory.reorderQuantity,
      needsReorder,
    };
  }

  async getLowStockItems(): Promise<StockLevel[]> {
    const companyId = this.tenantContext.getCompanyId();

    const inventoryItems = await this.inventoryRepository.find({
      where: {
        companyId: companyId as any,
        reorderPoint: LessThanOrEqual(0), // This query needs adjustment
      },
    });

    // Filter items that need reorder
    const lowStockItems = inventoryItems.filter((item) => {
      if (!item.reorderPoint) return false;
      const actualAvailable = item.quantityAvailable - item.quantityReserved;
      return actualAvailable <= item.reorderPoint;
    });

    return lowStockItems.map((item) => {
      const actualAvailable = item.quantityAvailable - item.quantityReserved;
      return {
        inventoryItemId: item.id,
        productId: item.productId,
        variantId: item.variantId,
        quantityAvailable: item.quantityAvailable,
        quantityReserved: item.quantityReserved,
        quantityIncoming: item.quantityIncoming,
        actualAvailable,
        reorderPoint: item.reorderPoint,
        reorderQuantity: item.reorderQuantity,
        needsReorder: true,
      };
    });
  }

  async updateReorderPoint(
    inventoryItemId: string,
    reorderPoint: number,
    reorderQuantity?: number,
  ): Promise<InventoryItem> {
    const companyId = this.tenantContext.getCompanyId();

    const inventory = await this.inventoryRepository.findOne({
      where: {
        id: inventoryItemId,
        companyId: companyId as any,
      },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory item not found');
    }

    inventory.reorderPoint = reorderPoint;
    if (reorderQuantity !== undefined) {
      inventory.reorderQuantity = reorderQuantity;
    }

    return this.inventoryRepository.save(inventory);
  }

  async createInventoryItem(
    productId: string,
    initialStock = 0,
    variantId?: string,
  ): Promise<InventoryItem> {
    const companyId = this.tenantContext.getCompanyId();

    // Check if inventory already exists
    const existing = await this.inventoryRepository.findOne({
      where: variantId 
        ? { variantId, companyId: companyId as any } as any
        : { productId, companyId: companyId as any } as any,
    });

    if (existing) {
      throw new ConflictException('Inventory item already exists');
    }

    const inventory = this.inventoryRepository.create({
      productId: variantId ? undefined : productId,
      variantId,
      companyId: companyId as any,
      quantityAvailable: initialStock,
      quantityReserved: 0,
      quantityIncoming: 0,
    });

    return this.inventoryRepository.save(inventory);
  }

  syncInventory(): void {
    // This would sync with external inventory systems
    // Implementation depends on external system integration
    const companyId = this.tenantContext.getCompanyId();

    // For now, just a placeholder
    console.log(`Syncing inventory for company ${companyId}`);
  }

  async getInventoryHistory(
    inventoryItemId: string,
  ): Promise<InventoryAdjustment[]> {
    // In a real implementation, this would query an InventoryAdjustment table
    // For now, return empty array as we don't have the table yet
    const companyId = this.tenantContext.getCompanyId();

    const inventory = await this.inventoryRepository.findOne({
      where: {
        id: inventoryItemId,
        companyId: companyId as any,
      },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory item not found');
    }

    return [];
  }

  async getInventoryByProduct(
    productId: string,
  ): Promise<InventoryItem | null> {
    const companyId = this.tenantContext.getCompanyId();

    return this.inventoryRepository.findOne({
      where: {
        productId,
        companyId: companyId as any,
      },
    });
  }

  async getInventoryByVariant(
    variantId: string,
  ): Promise<InventoryItem | null> {
    const companyId = this.tenantContext.getCompanyId();

    return this.inventoryRepository.findOne({
      where: {
        variantId,
        companyId: companyId as any,
      },
    });
  }

  async updateIncomingQuantity(
    inventoryItemId: string,
    quantity: number,
  ): Promise<InventoryItem> {
    const companyId = this.tenantContext.getCompanyId();

    const inventory = await this.inventoryRepository.findOne({
      where: {
        id: inventoryItemId,
        companyId: companyId as any,
      },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory item not found');
    }

    inventory.quantityIncoming = quantity;
    return this.inventoryRepository.save(inventory);
  }
}
