import { faker } from '@faker-js/faker';
import { Repository, DataSource } from 'typeorm';
import { Cart, CartStatus } from '../../src/modules/cart/entities/cart.entity';
import { CartItem } from '../../src/modules/cart/entities/cart-item.entity';
import { Product } from '../../src/modules/product/entities/product.entity';
import { ProductVariant } from '../../src/modules/product/entities/product-variant.entity';
import { CustomerProfile } from '../../src/modules/customer/entities/customer-profile.entity';
import {
  toOrganizationId,
  toCompanyId,
  toUserId,
  toProductId,
  toCartId,
  toCartItemId,
  toCustomerId,
} from '../../src/common/types/branded-types';

export interface CreateTestCartOptions {
  organizationId?: string;
  companyId?: string;
  customerId?: string;
  sessionId?: string;
  status?: CartStatus;
  itemCount?: number;
  expiresInDays?: number;
  currency?: string;
  withPriceChanges?: boolean;
  withUnavailableItems?: boolean;
}

export interface CreateTestCartItemOptions {
  cartId?: string;
  productId?: string;
  productVariantId?: string;
  quantity?: number;
  priceAtAdded?: number;
  currentPrice?: number;
  taxRate?: number;
  discountPercentage?: number;
  priceChanged?: boolean;
  isAvailable?: boolean;
  unavailableReason?: string;
}

export class CartTestFactory {
  private cartRepository: Repository<Cart>;
  private cartItemRepository: Repository<CartItem>;
  private productRepository: Repository<Product>;
  private customerRepository: Repository<CustomerProfile>;

  constructor(private dataSource: DataSource) {
    this.cartRepository = dataSource.getRepository(Cart);
    this.cartItemRepository = dataSource.getRepository(CartItem);
    this.productRepository = dataSource.getRepository(Product);
    this.customerRepository = dataSource.getRepository(CustomerProfile);
  }

  /**
   * Generate mock cart data without persisting
   */
  generateMockCart(options: CreateTestCartOptions = {}): Cart {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (options.expiresInDays || 7));

    const cart = new Cart();
    cart.id = faker.string.uuid();
    cart.organizationId = toOrganizationId(
      options.organizationId || faker.string.uuid()
    );
    cart.companyId = toCompanyId(options.companyId || faker.string.uuid());
    cart.customerId = options.customerId
      ? toUserId(options.customerId)
      : options.sessionId
      ? undefined
      : toUserId(faker.string.uuid());
    cart.sessionId = options.sessionId || (!cart.customerId ? faker.string.uuid() : undefined);
    cart.status = options.status || CartStatus.ACTIVE;
    cart.expiresAt = expiresAt;
    cart.currency = options.currency || 'USD';
    cart.subtotal = 0;
    cart.taxAmount = 0;
    cart.shippingAmount = 0;
    cart.discountAmount = 0;
    cart.total = 0;
    cart.items = [];
    cart.version = 1;
    cart.createdAt = new Date();
    cart.updatedAt = new Date();

    return cart;
  }

  /**
   * Generate mock cart item data without persisting
   */
  generateMockCartItem(options: CreateTestCartItemOptions = {}): CartItem {
    const priceAtAdded = options.priceAtAdded || faker.number.float({ min: 10, max: 500, fractionDigits: 2 });
    const currentPrice = options.currentPrice || 
      (options.priceChanged ? faker.number.float({ min: 10, max: 500, fractionDigits: 2 }) : priceAtAdded);

    const item = new CartItem();
    item.id = faker.string.uuid();
    item.cartId = options.cartId || faker.string.uuid();
    item.productId = toProductId(options.productId || faker.string.uuid());
    item.productVariantId = options.productVariantId;
    item.quantity = options.quantity || faker.number.int({ min: 1, max: 10 });
    item.priceAtAdded = priceAtAdded;
    item.currentPrice = currentPrice;
    item.taxRateAtAdded = options.taxRate || 0.08;
    item.discountPercentage = options.discountPercentage || 0;
    item.priceChanged = options.priceChanged !== undefined ? options.priceChanged : currentPrice !== priceAtAdded;
    item.isAvailable = options.isAvailable !== undefined ? options.isAvailable : true;
    item.unavailableReason = options.unavailableReason;
    item.version = 1;
    item.createdAt = new Date();
    item.updatedAt = new Date();

    return item;
  }

  /**
   * Create a test cart with items in the database
   */
  async createCart(options: CreateTestCartOptions = {}): Promise<Cart> {
    const cart = this.generateMockCart(options);
    
    // Generate cart items
    const itemCount = options.itemCount || 0;
    const items: CartItem[] = [];
    
    for (let i = 0; i < itemCount; i++) {
      const item = this.generateMockCartItem({
        cartId: cart.id,
        priceChanged: options.withPriceChanges && i % 2 === 0,
        isAvailable: !(options.withUnavailableItems && i % 3 === 0),
        unavailableReason: options.withUnavailableItems && i % 3 === 0 
          ? 'Out of stock' 
          : undefined,
      });
      items.push(item);
    }

    // Calculate totals
    const totals = this.calculateCartTotals(items);
    cart.subtotal = totals.subtotal;
    cart.taxAmount = totals.taxAmount;
    cart.discountAmount = totals.discountAmount;
    cart.shippingAmount = itemCount > 0 ? 10 : 0;
    cart.total = totals.total + cart.shippingAmount;

    // Save cart and items
    const savedCart = await this.cartRepository.save(cart);
    
    if (items.length > 0) {
      const savedItems = await this.cartItemRepository.save(
        items.map(item => ({ ...item, cartId: savedCart.id }))
      );
      savedCart.items = savedItems;
    }

    return savedCart;
  }

  /**
   * Create multiple test carts
   */
  async createMultipleCarts(count: number, options: CreateTestCartOptions = {}): Promise<Cart[]> {
    const carts: Cart[] = [];
    
    for (let i = 0; i < count; i++) {
      const cart = await this.createCart({
        ...options,
        sessionId: options.sessionId ? `${options.sessionId}-${i}` : undefined,
      });
      carts.push(cart);
    }

    return carts;
  }

  /**
   * Create an abandoned cart
   */
  async createAbandonedCart(options: CreateTestCartOptions = {}): Promise<Cart> {
    const cart = await this.createCart({
      ...options,
      status: CartStatus.ABANDONED,
      itemCount: options.itemCount || 3,
    });

    // Set created date to past
    cart.createdAt = new Date(Date.now() - 48 * 60 * 60 * 1000); // 48 hours ago
    await this.cartRepository.save(cart);

    return cart;
  }

  /**
   * Create a guest cart ready for merging
   */
  async createGuestCart(sessionId: string, options: CreateTestCartOptions = {}): Promise<Cart> {
    return this.createCart({
      ...options,
      sessionId,
      customerId: undefined,
      itemCount: options.itemCount || 2,
    });
  }

  /**
   * Create a user cart for merging scenarios
   */
  async createUserCart(customerId: string, options: CreateTestCartOptions = {}): Promise<Cart> {
    return this.createCart({
      ...options,
      customerId,
      sessionId: undefined,
      itemCount: options.itemCount || 1,
    });
  }

  /**
   * Create an expired cart
   */
  async createExpiredCart(options: CreateTestCartOptions = {}): Promise<Cart> {
    const cart = await this.createCart({
      ...options,
      status: CartStatus.EXPIRED,
      expiresInDays: -1, // Already expired
    });

    return cart;
  }

  /**
   * Create a cart with specific product
   */
  async createCartWithProduct(
    product: Product,
    options: CreateTestCartOptions = {}
  ): Promise<Cart> {
    const cart = await this.createCart(options);
    
    const item = this.generateMockCartItem({
      cartId: cart.id,
      productId: product.id,
      quantity: 2,
      priceAtAdded: product.basePrice,
    });

    const savedItem = await this.cartItemRepository.save(item);
    cart.items = [savedItem];

    // Update totals
    const totals = this.calculateCartTotals([savedItem]);
    cart.subtotal = totals.subtotal;
    cart.taxAmount = totals.taxAmount;
    cart.total = totals.total + 10; // shipping
    
    await this.cartRepository.save(cart);

    return cart;
  }

  /**
   * Add item to existing cart
   */
  async addItemToCart(
    cart: Cart,
    options: CreateTestCartItemOptions = {}
  ): Promise<CartItem> {
    const item = this.generateMockCartItem({
      ...options,
      cartId: cart.id,
    });

    const savedItem = await this.cartItemRepository.save(item);

    // Update cart totals
    cart.items = cart.items || [];
    cart.items.push(savedItem);
    
    const totals = this.calculateCartTotals(cart.items);
    cart.subtotal = totals.subtotal;
    cart.taxAmount = totals.taxAmount;
    cart.discountAmount = totals.discountAmount;
    cart.total = totals.total + (cart.shippingAmount || 10);
    
    await this.cartRepository.save(cart);

    return savedItem;
  }

  /**
   * Create cart operation result mock
   */
  createCartOperationResult(success: boolean, cart?: Cart, error?: any) {
    return {
      success,
      data: cart,
      error: error || undefined,
      warnings: [],
    };
  }

  /**
   * Calculate cart totals from items
   */
  private calculateCartTotals(items: CartItem[]) {
    let subtotal = 0;
    let taxAmount = 0;
    let discountAmount = 0;

    for (const item of items) {
      const itemSubtotal = item.priceAtAdded * item.quantity;
      subtotal += itemSubtotal;
      taxAmount += itemSubtotal * item.taxRateAtAdded;
      discountAmount += itemSubtotal * (item.discountPercentage / 100);
    }

    const total = subtotal + taxAmount - discountAmount;

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      taxAmount: Math.round(taxAmount * 100) / 100,
      discountAmount: Math.round(discountAmount * 100) / 100,
      total: Math.round(total * 100) / 100,
    };
  }

  /**
   * Clean up all test carts
   */
  async cleanup(organizationId?: string, companyId?: string): Promise<void> {
    const whereClause: any = {};
    
    if (organizationId) {
      whereClause.organizationId = toOrganizationId(organizationId);
    }
    
    if (companyId) {
      whereClause.companyId = toCompanyId(companyId);
    }

    if (Object.keys(whereClause).length > 0) {
      await this.cartRepository.delete(whereClause);
    }
  }

  /**
   * Assert cart equality for testing
   */
  assertCartEqual(actual: Cart, expected: Partial<Cart>): void {
    if (expected.id !== undefined) {
      expect(actual.id).toBe(expected.id);
    }
    if (expected.status !== undefined) {
      expect(actual.status).toBe(expected.status);
    }
    if (expected.customerId !== undefined) {
      expect(actual.customerId).toBe(expected.customerId);
    }
    if (expected.sessionId !== undefined) {
      expect(actual.sessionId).toBe(expected.sessionId);
    }
    if (expected.total !== undefined) {
      expect(actual.total).toBeCloseTo(expected.total, 2);
    }
    if (expected.items !== undefined) {
      expect(actual.items?.length).toBe(expected.items.length);
    }
  }

  /**
   * Assert cart item equality for testing
   */
  assertCartItemEqual(actual: CartItem, expected: Partial<CartItem>): void {
    if (expected.productId !== undefined) {
      expect(actual.productId).toBe(expected.productId);
    }
    if (expected.quantity !== undefined) {
      expect(actual.quantity).toBe(expected.quantity);
    }
    if (expected.priceAtAdded !== undefined) {
      expect(actual.priceAtAdded).toBeCloseTo(expected.priceAtAdded, 2);
    }
    if (expected.isAvailable !== undefined) {
      expect(actual.isAvailable).toBe(expected.isAvailable);
    }
  }

  /**
   * Create mock cart context for testing
   */
  createMockCartContext(overrides: any = {}) {
    return {
      customerId: faker.string.uuid(),
      companyId: faker.string.uuid(),
      sessionId: faker.string.uuid(),
      ...overrides,
    };
  }

  /**
   * Create mock add to cart input
   */
  createMockAddToCartInput(overrides: any = {}) {
    return {
      cartId: faker.string.uuid(),
      productId: faker.string.uuid(),
      quantity: faker.number.int({ min: 1, max: 5 }),
      productVariantId: undefined,
      metadata: {},
      ...overrides,
    };
  }
}

/**
 * Factory function to create CartTestFactory instance
 */
export function createCartTestFactory(dataSource: DataSource): CartTestFactory {
  return new CartTestFactory(dataSource);
}