import { validate } from 'class-validator';
import { InventoryItem } from '../../entities/inventory-item.entity';
import { ProductTestFactory } from '../factories/product-test.factory';
import { toCompanyId } from '../../../../common/types/branded-types';

describe('InventoryItem Entity', () => {
  describe('Entity Creation', () => {
    it('should create inventory item with valid data', async () => {
      const inventoryData = ProductTestFactory.createInventoryItem();
      const inventory = Object.assign(new InventoryItem(), inventoryData);

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.id).toBe(inventoryData.id);
      expect(inventory.quantityAvailable).toBe(inventoryData.quantityAvailable);
      expect(inventory.quantityReserved).toBe(inventoryData.quantityReserved);
    });

    it('should require companyId', async () => {
      const inventory = new InventoryItem();
      inventory.productId = 'product-1';
      inventory.quantityAvailable = 100;

      const errors = await validate(inventory);
      const errorProperties = errors.map((e) => e.property);
      expect(errorProperties).toContain('companyId');
    });

    it('should require either productId or variantId but not both', async () => {
      const inventoryBoth = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        variantId: 'variant-1',
        quantityAvailable: 100,
      });

      const errorsB = await validate(inventoryBoth);
      expect(errorsB.length).toBeGreaterThan(0);

      const inventoryNeither = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        quantityAvailable: 100,
      });

      const errorsN = await validate(inventoryNeither);
      expect(errorsN.length).toBeGreaterThan(0);
    });

    it('should accept inventory for product', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.productId).toBe('product-1');
      expect(inventory.variantId).toBeUndefined();
    });

    it('should accept inventory for variant', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        variantId: 'variant-1',
        quantityAvailable: 100,
        quantityReserved: 0,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.variantId).toBe('variant-1');
      expect(inventory.productId).toBeUndefined();
    });
  });

  describe('Quantity Management', () => {
    it('should accept positive quantityAvailable', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.quantityAvailable).toBe(100);
    });

    it('should accept zero quantityAvailable', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 0,
        quantityReserved: 0,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.quantityAvailable).toBe(0);
    });

    it('should reject negative quantityAvailable', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: -10,
        quantityReserved: 0,
      });

      const errors = await validate(inventory);
      const quantityError = errors.find(
        (e) => e.property === 'quantityAvailable',
      );
      expect(quantityError).toBeDefined();
    });

    it('should accept positive quantityReserved', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 10,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.quantityReserved).toBe(10);
    });

    it('should reject negative quantityReserved', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: -5,
      });

      const errors = await validate(inventory);
      const reservedError = errors.find(
        (e) => e.property === 'quantityReserved',
      );
      expect(reservedError).toBeDefined();
    });

    it('should accept quantityIncoming', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
        quantityIncoming: 50,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.quantityIncoming).toBe(50);
    });

    it('should reject negative quantityIncoming', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
        quantityIncoming: -10,
      });

      const errors = await validate(inventory);
      const incomingError = errors.find(
        (e) => e.property === 'quantityIncoming',
      );
      expect(incomingError).toBeDefined();
    });
  });

  describe('Default Values', () => {
    it('should default quantityAvailable to 0', () => {
      const inventory = new InventoryItem();
      expect(inventory.quantityAvailable).toBe(0);
    });

    it('should default quantityReserved to 0', () => {
      const inventory = new InventoryItem();
      expect(inventory.quantityReserved).toBe(0);
    });

    it('should default quantityIncoming to 0', () => {
      const inventory = new InventoryItem();
      expect(inventory.quantityIncoming).toBe(0);
    });
  });

  describe('Reorder Management', () => {
    it('should accept reorderPoint', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
        reorderPoint: 20,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.reorderPoint).toBe(20);
    });

    it('should accept null reorderPoint', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
        reorderPoint: null,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect((inventory as any).reorderPoint).toBeNull();
    });

    it('should reject negative reorderPoint', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
        reorderPoint: -5,
      });

      const errors = await validate(inventory);
      const reorderError = errors.find((e) => e.property === 'reorderPoint');
      expect(reorderError).toBeDefined();
    });

    it('should accept reorderQuantity', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
        reorderQuantity: 50,
      });

      const errors = await validate(inventory);
      expect(errors).toHaveLength(0);
      expect(inventory.reorderQuantity).toBe(50);
    });

    it('should reject negative reorderQuantity', async () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 0,
        reorderQuantity: -10,
      });

      const errors = await validate(inventory);
      const reorderQtyError = errors.find(
        (e) => e.property === 'reorderQuantity',
      );
      expect(reorderQtyError).toBeDefined();
    });
  });

  describe('Inventory Calculations', () => {
    it('should calculate actual available quantity', () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 20,
      });

      const actualAvailable =
        inventory.quantityAvailable - inventory.quantityReserved;
      expect(actualAvailable).toBe(80);
    });

    it('should determine if reorder is needed', () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 15,
        quantityReserved: 5,
        reorderPoint: 20,
      });

      const actualAvailable =
        inventory.quantityAvailable - inventory.quantityReserved;
      const needsReorder = actualAvailable <= (inventory.reorderPoint || 0);
      expect(needsReorder).toBe(true);
    });

    it('should calculate total expected quantity', () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
        quantityReserved: 20,
        quantityIncoming: 50,
      });

      const totalExpected =
        inventory.quantityAvailable + inventory.quantityIncoming;
      expect(totalExpected).toBe(150);
    });
  });

  describe('Relationships', () => {
    it('should define relationship to product', () => {
      const inventory = new InventoryItem();
      expect(inventory).toHaveProperty('product');
    });

    it('should define relationship to variant', () => {
      const inventory = new InventoryItem();
      expect(inventory).toHaveProperty('variant');
    });
  });

  describe('Timestamps', () => {
    it('should have updatedAt field', () => {
      const inventory = new InventoryItem();
      expect(inventory).toHaveProperty('updatedAt');
    });

    it('should not have createdAt field', () => {
      const inventory = new InventoryItem();
      expect(inventory).not.toHaveProperty('createdAt');
    });
  });

  describe('Tenant Scoping', () => {
    it('should enforce company isolation', () => {
      const inventory1 = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 100,
      });

      const inventory2 = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-2'),
        productId: 'product-1',
        quantityAvailable: 50,
      });

      expect(inventory1.productId).toBe(inventory2.productId);
      expect(inventory1.companyId).not.toBe(inventory2.companyId);
      expect(inventory1.quantityAvailable).not.toBe(
        inventory2.quantityAvailable,
      );
    });
  });

  describe('Stock Validation', () => {
    it('should validate reserved quantity does not exceed available', () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 50,
        quantityReserved: 60,
      });

      const isValid = inventory.quantityReserved <= inventory.quantityAvailable;
      expect(isValid).toBe(false);
    });

    it('should allow reserved equal to available', () => {
      const inventory = Object.assign(new InventoryItem(), {
        companyId: toCompanyId('comp-1'),
        productId: 'product-1',
        quantityAvailable: 50,
        quantityReserved: 50,
      });

      const isValid = inventory.quantityReserved <= inventory.quantityAvailable;
      expect(isValid).toBe(true);
    });
  });

  describe('Variant Inventory', () => {
    it('should support inventory for multiple variants', () => {
      const { inventory } = ProductTestFactory.createProductWithVariants(3);

      expect(inventory).toHaveLength(3);
      expect(inventory[0].quantityAvailable).toBe(50);
      expect(inventory[1].quantityAvailable).toBe(60);
      expect(inventory[2].quantityAvailable).toBe(70);

      inventory.forEach((item) => {
        expect(item.variantId).toBeDefined();
        expect(item.productId).toBeUndefined();
      });
    });
  });

  describe('Bulk Operations', () => {
    it('should support bulk inventory adjustments', () => {
      const { products, inventory } =
        ProductTestFactory.createProductsInCategory('category-1', 5);

      expect(products).toHaveLength(5);
      expect(inventory).toHaveLength(5);

      inventory.forEach((item, index) => {
        expect(item.productId).toBe(products[index].id);
        expect(item.quantityAvailable).toBe(100 - index * 10);
      });
    });
  });
});
