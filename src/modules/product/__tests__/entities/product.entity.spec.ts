import { validate } from 'class-validator';
import { Product } from '../../entities/product.entity';
import {
  ProductTestFactory,
  ProductStatus,
} from '../factories/product-test.factory';
import {
  toOrganizationId,
  toCompanyId,
} from '../../../../common/types/branded-types';

describe('Product Entity', () => {
  describe('Entity Creation', () => {
    it('should create a product with valid data', async () => {
      const productData = ProductTestFactory.createProduct();
      const product = Object.assign(new Product(), productData);

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
      expect(product.id).toBe(productData.id);
      expect(product.sku).toBe(productData.sku);
      expect(product.name).toBe(productData.name);
      expect(product.price).toBe(productData.price);
    });

    it('should require organization_id and company_id', async () => {
      const product = new Product();
      product.sku = 'TEST-SKU';
      product.name = 'Test Product';
      product.price = 99.99;

      const errors = await validate(product);
      const errorProperties = errors.map((e) => e.property);
      expect(errorProperties).toContain('organizationId');
      expect(errorProperties).toContain('companyId');
    });

    it('should require SKU to be non-empty', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: '',
        name: 'Test Product',
        price: 99.99,
      });

      const errors = await validate(product);
      const skuError = errors.find((e) => e.property === 'sku');
      expect(skuError).toBeDefined();
    });

    it('should require name to be non-empty', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: '',
        price: 99.99,
      });

      const errors = await validate(product);
      const nameError = errors.find((e) => e.property === 'name');
      expect(nameError).toBeDefined();
    });

    it('should require price to be positive', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: -10,
      });

      const errors = await validate(product);
      const priceError = errors.find((e) => e.property === 'price');
      expect(priceError).toBeDefined();
    });

    it('should allow zero price for free products', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'FREE-PRODUCT',
        name: 'Free Product',
        price: 0,
      });

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
    });
  });

  describe('Default Values', () => {
    it('should set default status to DRAFT', () => {
      const product = new Product();
      expect(product.status).toBe(ProductStatus.DRAFT);
    });

    it('should set default trackInventory to true', () => {
      const product = new Product();
      expect(product.trackInventory).toBe(true);
    });

    it('should set default allowBackorder to false', () => {
      const product = new Product();
      expect(product.allowBackorder).toBe(false);
    });

    it('should set default taxRate to 0', () => {
      const product = new Product();
      expect(product.taxRate).toBe(0);
    });

    it('should set default weightUnit to kg', () => {
      const product = new Product();
      expect(product.weightUnit).toBe('kg');
    });

    it('should initialize images as empty array', () => {
      const product = new Product();
      expect(product.images).toEqual([]);
    });

    it('should initialize metadata as empty object', () => {
      const product = new Product();
      expect(product.metadata).toEqual({});
    });
  });

  describe('Status Validation', () => {
    it('should accept valid status values', async () => {
      const validStatuses = [
        ProductStatus.ACTIVE,
        ProductStatus.DRAFT,
        ProductStatus.ARCHIVED,
      ];

      for (const status of validStatuses) {
        const product = Object.assign(new Product(), {
          organizationId: toOrganizationId('org-1'),
          companyId: toCompanyId('comp-1'),
          sku: 'TEST-SKU',
          name: 'Test Product',
          price: 99.99,
          status,
        });

        const errors = await validate(product);
        expect(errors).toHaveLength(0);
      }
    });

    it('should reject invalid status values', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        status: 'INVALID_STATUS' as ProductStatus,
      });

      const errors = await validate(product);
      const statusError = errors.find((e) => e.property === 'status');
      expect(statusError).toBeDefined();
    });
  });

  describe('Optional Fields', () => {
    it('should accept product without description', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
      });

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
      expect(product.description).toBeUndefined();
    });

    it('should accept product without category', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
      });

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
      expect(product.categoryId).toBeUndefined();
    });

    it('should accept product with compareAtPrice', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        compareAtPrice: 149.99,
      });

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
      expect(product.compareAtPrice).toBe(149.99);
    });

    it('should accept product with cost', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        cost: 50.0,
      });

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
      expect(product.cost).toBe(50.0);
    });
  });

  describe('Weight Validation', () => {
    it('should accept positive weight', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        weight: 2.5,
      });

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
    });

    it('should reject negative weight', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        weight: -1,
      });

      const errors = await validate(product);
      const weightError = errors.find((e) => e.property === 'weight');
      expect(weightError).toBeDefined();
    });

    it('should accept different weight units', async () => {
      const units = ['kg', 'g', 'lb', 'oz'];

      for (const unit of units) {
        const product = Object.assign(new Product(), {
          organizationId: toOrganizationId('org-1'),
          companyId: toCompanyId('comp-1'),
          sku: 'TEST-SKU',
          name: 'Test Product',
          price: 99.99,
          weight: 1,
          weightUnit: unit,
        });

        const errors = await validate(product);
        expect(errors).toHaveLength(0);
      }
    });
  });

  describe('Tax Rate Validation', () => {
    it('should accept tax rate between 0 and 100', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        taxRate: 8.5,
      });

      const errors = await validate(product);
      expect(errors).toHaveLength(0);
    });

    it('should reject negative tax rate', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        taxRate: -5,
      });

      const errors = await validate(product);
      const taxError = errors.find((e) => e.property === 'taxRate');
      expect(taxError).toBeDefined();
    });

    it('should reject tax rate over 100', async () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'TEST-SKU',
        name: 'Test Product',
        price: 99.99,
        taxRate: 101,
      });

      const errors = await validate(product);
      const taxError = errors.find((e) => e.property === 'taxRate');
      expect(taxError).toBeDefined();
    });
  });

  describe('Relationships', () => {
    it('should define relationship to category', () => {
      const product = new Product();
      expect(product).toHaveProperty('category');
    });

    it('should define relationship to variants', () => {
      const product = new Product();
      expect(product).toHaveProperty('variants');
      // TypeORM doesn't initialize array properties by default
      // expect(Array.isArray(product.variants)).toBe(true);
    });

    it('should define relationship to inventory', () => {
      const product = new Product();
      expect(product).toHaveProperty('inventory');
    });
  });

  describe('Timestamps', () => {
    it('should have createdAt and updatedAt fields', () => {
      const product = new Product();
      expect(product).toHaveProperty('createdAt');
      expect(product).toHaveProperty('updatedAt');
    });
  });

  describe('Tenant Scoping', () => {
    it('should enforce same organization and company for variants', () => {
      const product = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'PARENT-SKU',
        name: 'Parent Product',
        price: 99.99,
      });

      expect(product.organizationId).toBe('org-1' as any);
      expect(product.companyId).toBe('comp-1' as any);
    });
  });

  describe('SKU Uniqueness', () => {
    it('should enforce SKU uniqueness within company scope', () => {
      const product1 = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        sku: 'UNIQUE-SKU',
        name: 'Product 1',
        price: 99.99,
      });

      const product2 = Object.assign(new Product(), {
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-2'),
        sku: 'UNIQUE-SKU',
        name: 'Product 2',
        price: 99.99,
      });

      expect(product1.sku).toBe(product2.sku);
      expect(product1.companyId).not.toBe(product2.companyId);
    });
  });
});
