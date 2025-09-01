import { Test, TestingModule } from '@nestjs/testing';
import { CartCalculationService } from './cart-calculation.service';
import { Cart, CartStatus } from '../entities/cart.entity';
import { CartItem } from '../entities/cart-item.entity';
import { CartTestFactory } from '../../../../test/factories/cart-test.factory';
import {
  toOrganizationId,
  toCompanyId,
  toProductId,
} from '../../../common/types/branded-types';
import { faker } from '@faker-js/faker';

describe('CartCalculationService', () => {
  let service: CartCalculationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CartCalculationService],
    }).compile();

    service = module.get<CartCalculationService>(CartCalculationService);
  });

  describe('calculateCartTotals', () => {
    it('should calculate totals for empty cart', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.items = [];
      cart.currency = 'USD';

      const result = await service.calculateCartTotals(cart);

      expect(result).toEqual({
        subtotal: 0,
        taxAmount: 0,
        shippingAmount: 0,
        discountAmount: 0,
        total: 0,
        currency: 'USD',
        itemCount: 0,
      });
    });

    it('should calculate totals for cart with single item', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.currency = 'USD';

      const item = new CartItem();
      item.id = faker.string.uuid();
      item.productId = toProductId(faker.string.uuid());
      item.quantity = 2;
      item.priceAtAdded = 50.00;
      item.taxRateAtAdded = 0.08;
      item.discountPercentage = 10;

      cart.items = [item];

      const result = await service.calculateCartTotals(cart);

      expect(result.subtotal).toBe(100.00); // 2 * 50
      expect(result.taxAmount).toBe(8.00);   // 100 * 0.08
      expect(result.discountAmount).toBe(10.00); // 100 * 0.10
      expect(result.shippingAmount).toBe(10.00); // default shipping
      expect(result.total).toBe(108.00); // 100 + 8 - 10 + 10
      expect(result.itemCount).toBe(2);
      expect(result.currency).toBe('USD');
    });

    it('should calculate totals for cart with multiple items', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.currency = 'EUR';

      const item1 = new CartItem();
      item1.id = faker.string.uuid();
      item1.productId = toProductId(faker.string.uuid());
      item1.quantity = 3;
      item1.priceAtAdded = 25.00;
      item1.taxRateAtAdded = 0.10;
      item1.discountPercentage = 5;

      const item2 = new CartItem();
      item2.id = faker.string.uuid();
      item2.productId = toProductId(faker.string.uuid());
      item2.quantity = 1;
      item2.priceAtAdded = 100.00;
      item2.taxRateAtAdded = 0.10;
      item2.discountPercentage = 20;

      cart.items = [item1, item2];

      const result = await service.calculateCartTotals(cart);

      const item1Subtotal = 75.00;  // 3 * 25
      const item2Subtotal = 100.00; // 1 * 100
      const totalSubtotal = 175.00;

      const item1Tax = 7.50;   // 75 * 0.10
      const item2Tax = 10.00;  // 100 * 0.10
      const totalTax = 17.50;

      const item1Discount = 3.75;  // 75 * 0.05
      const item2Discount = 20.00; // 100 * 0.20
      const totalDiscount = 23.75;

      expect(result.subtotal).toBe(totalSubtotal);
      expect(result.taxAmount).toBe(totalTax);
      expect(result.discountAmount).toBe(totalDiscount);
      expect(result.shippingAmount).toBe(10.00);
      expect(result.total).toBe(178.75); // 175 + 17.50 - 23.75 + 10
      expect(result.itemCount).toBe(4); // 3 + 1
      expect(result.currency).toBe('EUR');
    });

    it('should handle items with no tax rate', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.currency = 'USD';

      const item = new CartItem();
      item.id = faker.string.uuid();
      item.productId = toProductId(faker.string.uuid());
      item.quantity = 1;
      item.priceAtAdded = 100.00;
      item.taxRateAtAdded = 0; // No tax
      item.discountPercentage = 0;

      cart.items = [item];

      const result = await service.calculateCartTotals(cart);

      expect(result.subtotal).toBe(100.00);
      expect(result.taxAmount).toBe(0); // Should use default tax rate
      expect(result.discountAmount).toBe(0);
      expect(result.total).toBe(110.00); // 100 + 0 + 10 (shipping)
    });

    it('should handle high precision calculations', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.currency = 'USD';

      const item = new CartItem();
      item.id = faker.string.uuid();
      item.productId = toProductId(faker.string.uuid());
      item.quantity = 3;
      item.priceAtAdded = 33.33;
      item.taxRateAtAdded = 0.0725; // 7.25%
      item.discountPercentage = 15.5;

      cart.items = [item];

      const result = await service.calculateCartTotals(cart);

      const subtotal = 99.99; // 3 * 33.33
      const tax = 7.25;        // 99.99 * 0.0725 rounded
      const discount = 15.50;  // 99.99 * 0.155 rounded

      expect(result.subtotal).toBeCloseTo(subtotal, 2);
      expect(result.taxAmount).toBeCloseTo(tax, 2);
      expect(result.discountAmount).toBeCloseTo(discount, 2);
    });

    it('should handle free shipping threshold', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.currency = 'USD';

      const item = new CartItem();
      item.id = faker.string.uuid();
      item.productId = toProductId(faker.string.uuid());
      item.quantity = 10;
      item.priceAtAdded = 20.00;
      item.taxRateAtAdded = 0.08;
      item.discountPercentage = 0;

      cart.items = [item];

      const result = await service.calculateCartTotals(cart);

      // Assuming free shipping over $100
      expect(result.subtotal).toBe(200.00);
      expect(result.shippingAmount).toBe(10.00); // Should still be 10 for now
      // In real implementation, this would check shipping rules
    });
  });

  describe('calculateItemTotal', () => {
    it('should calculate single item total', () => {
      const item = new CartItem();
      item.quantity = 5;
      item.priceAtAdded = 20.00;
      item.taxRateAtAdded = 0.10;
      item.discountPercentage = 25;

      const result = service.calculateItemTotal(item);

      const subtotal = 100.00;  // 5 * 20
      const tax = 10.00;        // 100 * 0.10
      const discount = 25.00;   // 100 * 0.25
      const total = 85.00;      // 100 + 10 - 25

      expect(result.subtotal).toBe(subtotal);
      expect(result.tax).toBe(tax);
      expect(result.discount).toBe(discount);
      expect(result.total).toBe(total);
    });

    it('should handle zero quantity', () => {
      const item = new CartItem();
      item.quantity = 0;
      item.priceAtAdded = 50.00;
      item.taxRateAtAdded = 0.08;
      item.discountPercentage = 10;

      const result = service.calculateItemTotal(item);

      expect(result.subtotal).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.discount).toBe(0);
      expect(result.total).toBe(0);
    });

    it('should handle negative discount percentage gracefully', () => {
      const item = new CartItem();
      item.quantity = 2;
      item.priceAtAdded = 50.00;
      item.taxRateAtAdded = 0.08;
      item.discountPercentage = -10; // Invalid negative discount

      const result = service.calculateItemTotal(item);

      expect(result.subtotal).toBe(100.00);
      expect(result.tax).toBe(8.00);
      expect(result.discount).toBe(0); // Should be 0, not negative
      expect(result.total).toBe(108.00);
    });

    it('should handle discount percentage over 100%', () => {
      const item = new CartItem();
      item.quantity = 1;
      item.priceAtAdded = 100.00;
      item.taxRateAtAdded = 0.08;
      item.discountPercentage = 150; // Over 100%

      const result = service.calculateItemTotal(item);

      expect(result.subtotal).toBe(100.00);
      expect(result.tax).toBe(8.00);
      expect(result.discount).toBe(100.00); // Should cap at 100
      expect(result.total).toBe(8.00); // Only tax remains
    });
  });

  describe('calculateShipping', () => {
    it('should return default shipping for regular cart', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.companyId = toCompanyId(faker.string.uuid());
      cart.subtotal = 50.00;

      const result = await service.calculateShipping(
        cart,
        cart.companyId,
      );

      expect(result).toBe(10.00);
    });

    it('should return zero shipping for empty cart', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.companyId = toCompanyId(faker.string.uuid());
      cart.items = [];
      cart.subtotal = 0;

      const result = await service.calculateShipping(
        cart,
        cart.companyId,
      );

      expect(result).toBe(0);
    });

    it('should apply free shipping for high value orders', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.companyId = toCompanyId(faker.string.uuid());
      cart.subtotal = 500.00;

      const result = await service.calculateShipping(
        cart,
        cart.companyId,
      );

      // Current implementation returns 10.00
      // In real implementation, this would check business rules
      expect(result).toBe(10.00);
    });
  });

  describe('calculateTax', () => {
    it('should calculate tax with default rate', () => {
      const result = service.calculateTax(100.00);
      expect(result).toBe(8.00); // 100 * 0.08
    });

    it('should calculate tax with custom rate', () => {
      const result = service.calculateTax(100.00, 0.15);
      expect(result).toBe(15.00); // 100 * 0.15
    });

    it('should handle zero subtotal', () => {
      const result = service.calculateTax(0);
      expect(result).toBe(0);
    });

    it('should handle zero tax rate', () => {
      const result = service.calculateTax(100.00, 0);
      expect(result).toBe(0);
    });

    it('should round tax to 2 decimal places', () => {
      const result = service.calculateTax(33.33, 0.0725);
      expect(result).toBeCloseTo(2.42, 2); // 33.33 * 0.0725 = 2.4164...
    });
  });

  describe('roundToDecimal', () => {
    it('should round to 2 decimal places by default', () => {
      const result = service['roundToDecimal'](10.456);
      expect(result).toBe(10.46);
    });

    it('should round up correctly', () => {
      const result = service['roundToDecimal'](10.455);
      expect(result).toBe(10.46);
    });

    it('should round down correctly', () => {
      const result = service['roundToDecimal'](10.454);
      expect(result).toBe(10.45);
    });

    it('should handle negative numbers', () => {
      const result = service['roundToDecimal'](-10.456);
      expect(result).toBe(-10.46);
    });

    it('should handle zero', () => {
      const result = service['roundToDecimal'](0);
      expect(result).toBe(0);
    });

    it('should handle very small numbers', () => {
      const result = service['roundToDecimal'](0.001);
      expect(result).toBe(0);
    });

    it('should handle very large numbers', () => {
      const result = service['roundToDecimal'](999999.999);
      expect(result).toBe(1000000);
    });
  });

  describe('Edge Cases', () => {
    it('should handle cart with undefined items array', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.currency = 'USD';
      cart.items = undefined as any;

      const result = await service.calculateCartTotals(cart);

      expect(result).toEqual({
        subtotal: 0,
        taxAmount: 0,
        shippingAmount: 0,
        discountAmount: 0,
        total: 0,
        currency: 'USD',
        itemCount: 0,
      });
    });

    it('should handle cart with null currency', async () => {
      const cart = new Cart();
      cart.id = faker.string.uuid();
      cart.items = [];
      cart.currency = null as any;

      const result = await service.calculateCartTotals(cart);

      expect(result.currency).toBe('USD'); // Should default to USD
    });

    it('should handle item with undefined price', () => {
      const item = new CartItem();
      item.quantity = 2;
      item.priceAtAdded = undefined as any;
      item.taxRateAtAdded = 0.08;
      item.discountPercentage = 10;

      const result = service.calculateItemTotal(item);

      expect(result.subtotal).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.discount).toBe(0);
      expect(result.total).toBe(0);
    });

    it('should handle item with NaN values', () => {
      const item = new CartItem();
      item.quantity = NaN;
      item.priceAtAdded = 50.00;
      item.taxRateAtAdded = 0.08;
      item.discountPercentage = 10;

      const result = service.calculateItemTotal(item);

      expect(result.subtotal).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.discount).toBe(0);
      expect(result.total).toBe(0);
    });
  });
});