import { Test, TestingModule } from '@nestjs/testing';
import { CartService } from './cart.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cart } from '../entities/cart.entity';
import { CartItem } from '../entities/cart-item.entity';
import { Product } from '../../product/entities/product.entity';
import { CartCalculationService } from './cart-calculation.service';
import { CartInventoryService } from './cart-inventory.service';
import { CartSessionService } from './cart-session.service';
import { CartEventService } from './cart-event.service';
import { TenantContextService } from '../../../common/tenant/services/tenant-context.service';
import { ProductService } from '../../product/services/product.service';
import { RedisLockService } from '../../../common/services/redis-lock.service';
import {
  toOrganizationId,
  toCompanyId,
  toUserId,
  toProductId,
} from '../../../common/types/branded-types';
import { faker } from '@faker-js/faker';

describe('CartService (Simple)', () => {
  let service: CartService;
  let tenantContextService: TenantContextService;
  let productService: ProductService;

  const mockManager = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    create: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(),
    transaction: jest.fn((fn: any) => fn(mockManager)),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        {
          provide: getRepositoryToken(Cart),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(CartItem),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Product),
          useValue: {},
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: CACHE_MANAGER,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
        {
          provide: CartCalculationService,
          useValue: {
            calculateCartTotals: jest.fn().mockResolvedValue({
              subtotal: 100,
              taxAmount: 8,
              shippingAmount: 10,
              discountAmount: 0,
              total: 118,
              currency: 'USD',
              itemCount: 1,
            }),
            getProductTaxRate: jest.fn().mockResolvedValue(0.08),
          },
        },
        {
          provide: CartInventoryService,
          useValue: {
            checkAvailability: jest.fn().mockResolvedValue({
              available: true,
              availableQuantity: 10,
            }),
            reserveInventory: jest.fn().mockResolvedValue(true),
            releaseInventory: jest.fn().mockResolvedValue(true),
            validateCartItems: jest.fn(),
          },
        },
        {
          provide: CartSessionService,
          useValue: {
            getCartFromSession: jest.fn(),
            saveCartToSession: jest.fn(),
            clearCartSession: jest.fn(),
            setSessionCart: jest.fn(),
          },
        },
        {
          provide: CartEventService,
          useValue: {
            emitCartEvent: jest.fn(),
            trackAbandonedCart: jest.fn(),
            trackCartRecovery: jest.fn(),
          },
        },
        {
          provide: TenantContextService,
          useValue: {
            getTenantContext: jest.fn(),
            withTenantContext: jest.fn(),
            getOrganizationId: jest.fn(),
            getCompanyId: jest.fn(),
          },
        },
        {
          provide: ProductService,
          useValue: {
            findOne: jest.fn(),
            getProductVariant: jest.fn(),
          },
        },
        {
          provide: RedisLockService,
          useValue: {
            acquireLock: jest.fn().mockResolvedValue(true),
            releaseLock: jest.fn().mockResolvedValue(true),
            withLock: jest.fn().mockImplementation(async (_, fn) => fn()),
          },
        },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
    tenantContextService =
      module.get<TenantContextService>(TenantContextService);
    productService = module.get<ProductService>(ProductService);
  });

  describe('findById', () => {
    it('should find cart by id', async () => {
      const cartId = faker.string.uuid();
      const companyId = toCompanyId(faker.string.uuid());
      const mockCart = new Cart();
      mockCart.id = cartId;
      mockCart.companyId = companyId;

      const cartRepository = service['cartRepository'];
      jest.spyOn(cartRepository, 'findOne').mockResolvedValue(mockCart);

      const result = await service.findById(cartId, companyId);

      expect(result).toEqual(mockCart);
      expect(cartRepository.findOne).toHaveBeenCalledWith({
        where: { id: cartId, companyId },
        relations: ['items', 'items.product', 'items.productVariant'],
      });
    });

    it('should return null when cart not found', async () => {
      const cartId = faker.string.uuid();
      const companyId = toCompanyId(faker.string.uuid());

      const cartRepository = service['cartRepository'];
      jest.spyOn(cartRepository, 'findOne').mockResolvedValue(null);

      const result = await service.findById(cartId, companyId);

      expect(result).toBeNull();
    });
  });

  describe('addToCart', () => {
    it('should add item to cart successfully', async () => {
      const organizationId = toOrganizationId(faker.string.uuid());
      const companyId = toCompanyId(faker.string.uuid());
      const userId = toUserId(faker.string.uuid());
      const productId = faker.string.uuid();

      // Setup tenant context
      jest.spyOn(tenantContextService, 'getTenantContext').mockReturnValue({
        organizationId,
        companyId,
        userId,
      } as any);

      jest
        .spyOn(tenantContextService, 'getOrganizationId')
        .mockReturnValue(organizationId);

      // Mock product
      const mockProduct = new Product();
      mockProduct.id = productId;
      mockProduct.name = 'Test Product';
      mockProduct.price = 50;
      jest.spyOn(productService, 'findOne').mockResolvedValue(mockProduct);

      // Mock cart
      const mockCart = new Cart();
      mockCart.id = faker.string.uuid();
      mockCart.organizationId = organizationId;
      mockCart.companyId = companyId;
      mockCart.items = [];

      // Mock getOrCreateCart to return the cart
      jest.spyOn(service, 'getOrCreateCart').mockResolvedValue(mockCart);

      // Mock manager methods for transaction
      mockManager.findOne.mockResolvedValue(null); // No existing cart item
      mockManager.create.mockImplementation((_, data) => data);
      mockManager.save.mockImplementation((entity, data) => {
        if (entity === Cart) {
          return Promise.resolve({ ...mockCart, ...data });
        }
        return Promise.resolve(data || entity);
      });

      const result = await service.addToCart({
        cartId: mockCart.id,
        productId,
        quantity: 2,
      });

      expect(result.success).toBe(true);
      expect(result.cart).toBeDefined();
    });

    it('should handle product not found', async () => {
      const organizationId = toOrganizationId(faker.string.uuid());
      const companyId = toCompanyId(faker.string.uuid());
      const userId = toUserId(faker.string.uuid());
      const productId = faker.string.uuid();

      jest.spyOn(tenantContextService, 'getTenantContext').mockReturnValue({
        organizationId,
        companyId,
        userId,
      } as any);

      jest
        .spyOn(tenantContextService, 'getOrganizationId')
        .mockReturnValue(organizationId);
      jest.spyOn(productService, 'findOne').mockResolvedValue(null);

      // Mock cart
      const mockCart = new Cart();
      mockCart.id = faker.string.uuid();
      mockCart.organizationId = organizationId;
      mockCart.companyId = companyId;
      mockCart.items = [];

      // Mock getOrCreateCart to return the cart
      jest.spyOn(service, 'getOrCreateCart').mockResolvedValue(mockCart);

      // Mock manager methods for transaction
      mockManager.findOne.mockResolvedValue(null); // No existing cart item

      await expect(
        service.addToCart({
          cartId: mockCart.id,
          productId,
          quantity: 2,
        }),
      ).rejects.toThrow('Product not found');
    });
  });

  describe('clearCart', () => {
    it('should clear all items from cart', async () => {
      const companyId = toCompanyId(faker.string.uuid());
      const cartId = faker.string.uuid();

      const item1 = new CartItem();
      item1.id = faker.string.uuid();
      item1.productId = toProductId(faker.string.uuid());

      const item2 = new CartItem();
      item2.id = faker.string.uuid();
      item2.productId = toProductId(faker.string.uuid());

      const mockCart = new Cart();
      mockCart.id = cartId;
      mockCart.companyId = companyId;
      mockCart.items = [item1, item2];

      const cartRepository = service['cartRepository'];
      const cartItemRepository = service['cartItemRepository'];

      jest.spyOn(cartRepository, 'findOne').mockResolvedValue(mockCart);
      jest.spyOn(cartRepository, 'save').mockResolvedValue(mockCart);
      jest.spyOn(cartItemRepository, 'delete').mockResolvedValue({
        affected: 2,
        raw: {},
      });

      // Mock manager methods for transaction
      mockManager.findOne.mockResolvedValue(mockCart);
      mockManager.save.mockResolvedValue(mockCart);
      mockManager.delete.mockResolvedValue({ affected: 2, raw: {} });

      const result = await service.clearCart(cartId, companyId);

      expect(result.success).toBe(true);
      expect(mockManager.delete).toHaveBeenCalledWith(CartItem, { cartId });
    });
  });
});
