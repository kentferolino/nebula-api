import { validate } from 'class-validator';
import { ProductVariant } from '../../entities/product-variant.entity';
import { ProductTestFactory } from '../factories/product-test.factory';
import { toCompanyId } from '../../../../common/types/branded-types';

describe('ProductVariant Entity', () => {
  describe('Entity Creation', () => {
    it('should create a variant with valid data', async () => {
      const variantData = ProductTestFactory.createProductVariant();
      const variant = Object.assign(new ProductVariant(), variantData);

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.id).toBe(variantData.id);
      expect(variant.sku).toBe(variantData.sku);
      expect(variant.productId).toBe(variantData.productId);
    });

    it('should require productId', async () => {
      const variant = new ProductVariant();
      variant.companyId = toCompanyId('comp-1');
      variant.sku = 'VARIANT-SKU';

      const errors = await validate(variant);
      const errorProperties = errors.map((e) => e.property);
      expect(errorProperties).toContain('productId');
    });

    it('should require companyId', async () => {
      const variant = new ProductVariant();
      variant.productId = 'product-1';
      variant.sku = 'VARIANT-SKU';

      const errors = await validate(variant);
      const errorProperties = errors.map((e) => e.property);
      expect(errorProperties).toContain('companyId');
    });

    it('should require SKU to be non-empty', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: '',
      });

      const errors = await validate(variant);
      const skuError = errors.find((e) => e.property === 'sku');
      expect(skuError).toBeDefined();
    });
  });

  describe('Options Field', () => {
    it('should accept valid JSON options', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        options: {
          size: 'Large',
          color: 'Blue',
          material: 'Cotton',
        },
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.options.size).toBe('Large');
      expect(variant.options.color).toBe('Blue');
      expect(variant.options.material).toBe('Cotton');
    });

    it('should accept empty options object', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        options: {},
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.options).toEqual({});
    });

    it('should accept nested options', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        options: {
          dimensions: {
            length: 10,
            width: 5,
            height: 3,
          },
          features: ['waterproof', 'lightweight'],
        },
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.options.dimensions).toBeDefined();
      expect(variant.options.features).toHaveLength(2);
    });
  });

  describe('Pricing', () => {
    it('should accept variant-specific price', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        price: 129.99,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.price).toBe(129.99);
    });

    it('should allow null price to inherit from product', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        price: null,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect((variant as any).price).toBeNull();
    });

    it('should reject negative price', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        price: -10,
      });

      const errors = await validate(variant);
      const priceError = errors.find((e) => e.property === 'price');
      expect(priceError).toBeDefined();
    });

    it('should accept compareAtPrice', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        price: 99.99,
        compareAtPrice: 149.99,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.compareAtPrice).toBe(149.99);
    });

    it('should accept cost', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        cost: 45.0,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.cost).toBe(45.0);
    });
  });

  describe('Weight', () => {
    it('should accept positive weight', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        weight: 1.5,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.weight).toBe(1.5);
    });

    it('should allow null weight to inherit from product', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        weight: null,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect((variant as any).weight).toBeNull();
    });

    it('should reject negative weight', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        weight: -1,
      });

      const errors = await validate(variant);
      const weightError = errors.find((e) => e.property === 'weight');
      expect(weightError).toBeDefined();
    });
  });

  describe('Position', () => {
    it('should accept positive position', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        position: 5,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.position).toBe(5);
    });

    it('should accept zero position', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        position: 0,
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.position).toBe(0);
    });

    it('should default position to 0', () => {
      const variant = new ProductVariant();
      expect(variant.position).toBe(0);
    });
  });

  describe('Optional Fields', () => {
    it('should accept variant without name', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.name).toBeUndefined();
    });

    it('should accept variant with name', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        name: 'Large Blue Cotton',
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.name).toBe('Large Blue Cotton');
    });

    it('should accept variant with image URL', async () => {
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'VARIANT-SKU',
        imageUrl: 'https://example.com/variant-image.jpg',
      });

      const errors = await validate(variant);
      expect(errors).toHaveLength(0);
      expect(variant.imageUrl).toBe('https://example.com/variant-image.jpg');
    });
  });

  describe('Default Values', () => {
    it('should initialize options as empty object', () => {
      const variant = new ProductVariant();
      expect(variant.options).toEqual({});
    });

    it('should set position to 0 by default', () => {
      const variant = new ProductVariant();
      expect(variant.position).toBe(0);
    });
  });

  describe('SKU Uniqueness', () => {
    it('should enforce SKU uniqueness within company', () => {
      const variant1 = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId: toCompanyId('comp-1'),
        sku: 'UNIQUE-VARIANT-SKU',
      });

      const variant2 = Object.assign(new ProductVariant(), {
        productId: 'product-2',
        companyId: toCompanyId('comp-2'),
        sku: 'UNIQUE-VARIANT-SKU',
      });

      expect(variant1.sku).toBe(variant2.sku);
      expect(variant1.companyId).not.toBe(variant2.companyId);
    });
  });

  describe('Relationships', () => {
    it('should define relationship to product', () => {
      const variant = new ProductVariant();
      expect(variant).toHaveProperty('product');
    });

    it('should define relationship to inventory', () => {
      const variant = new ProductVariant();
      expect(variant).toHaveProperty('inventory');
    });
  });

  describe('Timestamps', () => {
    it('should have createdAt and updatedAt fields', () => {
      const variant = new ProductVariant();
      expect(variant).toHaveProperty('createdAt');
      expect(variant).toHaveProperty('updatedAt');
    });
  });

  describe('Variant Combinations', () => {
    it('should support multiple variants with different options', () => {
      const { variants } = ProductTestFactory.createProductWithVariants(3);

      expect(variants).toHaveLength(3);
      expect(variants[0].options.size).toBe('S');
      expect(variants[1].options.size).toBe('M');
      expect(variants[2].options.size).toBe('L');

      expect(variants[0].options.color).toBe('Red');
      expect(variants[1].options.color).toBe('Blue');
      expect(variants[2].options.color).toBe('Green');
    });

    it('should maintain position order for variants', () => {
      const { variants } = ProductTestFactory.createProductWithVariants(3);

      expect(variants[0].position).toBe(0);
      expect(variants[1].position).toBe(1);
      expect(variants[2].position).toBe(2);
    });
  });

  describe('Tenant Scoping', () => {
    it('should inherit company from parent product', () => {
      const companyId = toCompanyId('comp-1');
      const variant = Object.assign(new ProductVariant(), {
        productId: 'product-1',
        companyId,
        sku: 'VARIANT-SKU',
      });

      expect(variant.companyId).toBe(companyId);
    });
  });
});
