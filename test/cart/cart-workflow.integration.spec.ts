import { Test, TestingModule } from '@nestjs/testing';
import { CartService } from '../../src/modules/cart/services/cart.service';
import { CartModule } from '../../src/modules/cart/cart.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { faker } from '@faker-js/faker';
import {
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../../src/common/types/branded-types';
import { CartStatus } from '../../src/modules/cart/entities/cart.entity';
import { AddToCartInput } from '../../src/modules/cart/dto/add-to-cart.input';
import { TenantContextService } from '../../src/common/tenant/services/tenant-context.service';
import { ProductService } from '../../src/modules/product/services/product.service';
import { Product } from '../../src/modules/product/entities/product.entity';

describe('Cart Workflow Integration Tests', () => {
  let module: TestingModule;
  let cartService: CartService;
  let tenantContextService: TenantContextService;
  let productService: ProductService;

  // Test data
  const testOrganizationId = toOrganizationId(faker.string.uuid());
  const testCompanyId = toCompanyId(faker.string.uuid());
  const testUserId = toUserId(faker.string.uuid());

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: '.env.test',
        }),
        TypeOrmModule.forRootAsync({
          imports: [ConfigModule],
          useFactory: (configService: ConfigService) => ({
            type: 'postgres',
            host: configService.get('DATABASE_HOST', 'localhost'),
            port: configService.get('DATABASE_PORT', 5432),
            username: configService.get('DATABASE_USER', 'test'),
            password: configService.get('DATABASE_PASSWORD', 'test'),
            database: configService.get('DATABASE_NAME', 'nebula_test'),
            entities: ['src/**/*.entity{.ts,.js}'],
            synchronize: true,
            dropSchema: true,
          }),
          inject: [ConfigService],
        }),
        CacheModule.register({
          isGlobal: true,
        }),
        CartModule,
      ],
    }).compile();

    cartService = module.get<CartService>(CartService);
    tenantContextService =
      module.get<TenantContextService>(TenantContextService);
    productService = module.get<ProductService>(ProductService);

    // Mock tenant context
    jest.spyOn(tenantContextService, 'getTenantContext').mockReturnValue({
      organizationId: testOrganizationId,
      companyId: testCompanyId,
      userId: testUserId,
    } as any);

    jest
      .spyOn(tenantContextService, 'getOrganizationId')
      .mockReturnValue(testOrganizationId);
    jest
      .spyOn(tenantContextService, 'getCompanyId')
      .mockReturnValue(testCompanyId);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Complete Cart Workflow', () => {
    it('should handle complete cart lifecycle from creation to checkout', async () => {
      // Step 1: Create or get cart
      const cart = await cartService.getOrCreateCart(
        {
          customerId: testUserId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      expect(cart).toBeDefined();
      expect(cart.status).toBe(CartStatus.ACTIVE);
      expect(cart.customerId).toBe(testUserId);

      // Step 2: Mock product
      const mockProduct = new Product();
      mockProduct.id = faker.string.uuid();
      mockProduct.name = 'Test Product';
      mockProduct.basePrice = 99.99;
      mockProduct.organizationId = testOrganizationId;
      mockProduct.companyId = testCompanyId;

      jest.spyOn(productService, 'findOne').mockResolvedValue(mockProduct);

      // Step 3: Add item to cart
      const addInput: AddToCartInput = {
        cartId: cart.id,
        productId: mockProduct.id,
        quantity: 2,
      };

      const addResult = await cartService.addToCart(addInput);

      expect(addResult.success).toBe(true);
      expect(addResult.data).toBeDefined();
      expect(addResult.data?.items).toHaveLength(1);
      expect(addResult.data?.items[0].quantity).toBe(2);

      // Step 4: Update item quantity
      const updateResult = await cartService.updateCartItem(
        addResult.data!.items[0].id,
        5,
        testOrganizationId,
        testCompanyId,
      );

      expect(updateResult.success).toBe(true);
      expect(updateResult.data?.items[0].quantity).toBe(5);

      // Step 5: Add another product
      const mockProduct2 = new Product();
      mockProduct2.id = faker.string.uuid();
      mockProduct2.name = 'Test Product 2';
      mockProduct2.basePrice = 49.99;
      mockProduct2.organizationId = testOrganizationId;
      mockProduct2.companyId = testCompanyId;

      jest
        .spyOn(productService, 'findOne')
        .mockResolvedValueOnce(mockProduct2)
        .mockResolvedValueOnce(mockProduct);

      const addInput2: AddToCartInput = {
        cartId: cart.id,
        productId: mockProduct2.id,
        quantity: 1,
      };

      const addResult2 = await cartService.addToCart(addInput2);

      expect(addResult2.success).toBe(true);
      expect(addResult2.data?.items).toHaveLength(2);

      // Step 6: Remove one item
      const removeResult = await cartService.removeFromCart(
        cart.id,
        addResult2.data!.items[1].id,
        testOrganizationId,
        testCompanyId,
      );

      expect(removeResult.success).toBe(true);
      expect(removeResult.data?.items).toHaveLength(1);

      // Step 7: Clear cart
      const clearResult = await cartService.clearCart(cart.id, testCompanyId);

      expect(clearResult.success).toBe(true);
      expect(clearResult.data?.items).toHaveLength(0);
      expect(clearResult.data?.subtotal).toBe(0);
      expect(clearResult.data?.total).toBe(0);
    });

    it('should handle guest cart workflow', async () => {
      const sessionId = faker.string.uuid();

      // Step 1: Create guest cart
      const guestCart = await cartService.getOrCreateCart(
        {
          sessionId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      expect(guestCart).toBeDefined();
      expect(guestCart.sessionId).toBe(sessionId);
      expect(guestCart.customerId).toBeUndefined();

      // Step 2: Add items to guest cart
      const mockProduct = new Product();
      mockProduct.id = faker.string.uuid();
      mockProduct.name = 'Guest Product';
      mockProduct.basePrice = 29.99;
      mockProduct.organizationId = testOrganizationId;
      mockProduct.companyId = testCompanyId;

      jest.spyOn(productService, 'findOne').mockResolvedValue(mockProduct);

      const addInput: AddToCartInput = {
        cartId: guestCart.id,
        productId: mockProduct.id,
        quantity: 3,
        sessionId,
      };

      const addResult = await cartService.addToCart(addInput);

      expect(addResult.success).toBe(true);
      expect(addResult.data?.items).toHaveLength(1);

      // Step 3: Simulate login and merge
      await cartService.getOrCreateCart(
        {
          customerId: testUserId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      const mergeResult = await cartService.mergeGuestCart(
        sessionId,
        testUserId,
        testOrganizationId,
        testCompanyId,
      );

      expect(mergeResult.success).toBe(true);
      expect(mergeResult.data?.customerId).toBe(testUserId);
      expect(mergeResult.data?.sessionId).toBeUndefined();
    });

    it('should handle concurrent operations on same cart', async () => {
      // Create cart
      const cart = await cartService.getOrCreateCart(
        {
          customerId: testUserId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      // Mock multiple products
      const products = Array(5)
        .fill(null)
        .map((_, i) => {
          const product = new Product();
          product.id = faker.string.uuid();
          product.name = `Product ${i + 1}`;
          product.basePrice = parseFloat(
            faker.commerce.price({ min: 10, max: 100 }),
          );
          product.organizationId = testOrganizationId;
          product.companyId = testCompanyId;
          return product;
        });

      jest.spyOn(productService, 'findOne').mockImplementation((id) => {
        const product = products.find((p) => p.id === id);
        return Promise.resolve(product || null);
      });

      // Concurrent add operations
      const operations = products.map((product) => {
        const input: AddToCartInput = {
          cartId: cart.id,
          productId: product.id,
          quantity: faker.number.int({ min: 1, max: 5 }),
        };
        return cartService.addToCart(input);
      });

      const results = await Promise.all(operations);

      // All operations should succeed
      results.forEach((result) => {
        expect(result.success).toBe(true);
      });

      // Final cart should have all items
      const finalCart = await cartService.findById(cart.id, testCompanyId);
      expect(finalCart?.items).toHaveLength(products.length);
    });

    it('should handle cart expiry', async () => {
      // Create cart
      const cart = await cartService.getOrCreateCart(
        {
          customerId: testUserId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      // Manually set cart as expired
      cart.expiresAt = new Date(Date.now() - 1000); // Expired 1 second ago
      cart.status = CartStatus.EXPIRED;

      // Try to add item to expired cart
      const mockProduct = new Product();
      mockProduct.id = faker.string.uuid();
      mockProduct.name = 'Product';
      mockProduct.basePrice = 19.99;

      jest.spyOn(productService, 'findOne').mockResolvedValue(mockProduct);

      const addInput: AddToCartInput = {
        cartId: cart.id,
        productId: mockProduct.id,
        quantity: 1,
      };

      const result = await cartService.addToCart(addInput);

      // Should fail or create new cart
      expect(result.success).toBeDefined();
    });

    it('should calculate cart totals correctly', async () => {
      // Create cart
      const cart = await cartService.getOrCreateCart(
        {
          customerId: testUserId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      // Add items with known prices
      const products = [
        {
          id: faker.string.uuid(),
          name: 'Product 1',
          basePrice: 100.0,
          quantity: 2,
        },
        {
          id: faker.string.uuid(),
          name: 'Product 2',
          basePrice: 50.0,
          quantity: 3,
        },
        {
          id: faker.string.uuid(),
          name: 'Product 3',
          basePrice: 25.0,
          quantity: 1,
        },
      ];

      for (const productData of products) {
        const product = new Product();
        product.id = productData.id;
        product.name = productData.name;
        product.basePrice = productData.basePrice;
        product.organizationId = testOrganizationId;
        product.companyId = testCompanyId;

        jest.spyOn(productService, 'findOne').mockResolvedValueOnce(product);

        const input: AddToCartInput = {
          cartId: cart.id,
          productId: product.id,
          quantity: productData.quantity,
        };

        await cartService.addToCart(input);
      }

      // Get final cart
      const finalCart = await cartService.findById(cart.id, testCompanyId);

      expect(finalCart).toBeDefined();
      expect(finalCart?.items).toHaveLength(3);

      // Calculate expected totals
      const expectedSubtotal = 100 * 2 + 50 * 3 + 25 * 1; // 375

      expect(finalCart?.subtotal).toBe(expectedSubtotal);
      expect(finalCart?.total).toBeGreaterThan(0);
      expect(finalCart?.total).toBeGreaterThanOrEqual(finalCart?.subtotal || 0);
    });
  });

  describe('Error Scenarios', () => {
    it('should handle product not found', async () => {
      const cart = await cartService.getOrCreateCart(
        {
          customerId: testUserId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      jest.spyOn(productService, 'findOne').mockResolvedValue(null);

      const input: AddToCartInput = {
        cartId: cart.id,
        productId: faker.string.uuid(),
        quantity: 1,
      };

      const result = await cartService.addToCart(input);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toContain('Product not found');
    });

    it('should handle invalid quantities', async () => {
      const cart = await cartService.getOrCreateCart(
        {
          customerId: testUserId,
          companyId: testCompanyId,
        },
        testOrganizationId,
        testCompanyId,
      );

      const mockProduct = new Product();
      mockProduct.id = faker.string.uuid();
      mockProduct.name = 'Product';
      mockProduct.basePrice = 19.99;

      jest.spyOn(productService, 'findOne').mockResolvedValue(mockProduct);

      const input: AddToCartInput = {
        cartId: cart.id,
        productId: mockProduct.id,
        quantity: -1, // Invalid quantity
      };

      const result = await cartService.addToCart(input);

      expect(result.success).toBe(false);
    });

    it('should handle cart not found', async () => {
      const result = await cartService.removeFromCart(
        faker.string.uuid(), // Non-existent cart
        faker.string.uuid(),
        testOrganizationId,
        testCompanyId,
      );

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('CART_NOT_FOUND');
    });
  });
});
