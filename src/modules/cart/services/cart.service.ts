import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager, In } from 'typeorm';
import { Cart, CartStatus } from '../entities/cart.entity';
import { CartItem } from '../entities/cart-item.entity';
import { CartCalculationService } from './cart-calculation.service';
import { CartSessionService } from './cart-session.service';
import { CartInventoryService } from './cart-inventory.service';
import { CartEventService } from './cart-event.service';
import { TenantContextService } from '../../../common/tenant/services/tenant-context.service';
import { ProductService } from '../../product/services/product.service';
import { AddToCartInput } from '../dto/add-to-cart.input';
import {
  CartOperationResult,
  CartMergeResult,
  CartEventType,
  AddToCartContext,
  CartContext,
} from '../interfaces/cart-operation.interface';
import {
  toUserId,
  toCompanyId,
  toProductId,
  UserId,
  CompanyId,
} from '../../../common/types/branded-types';

@Injectable()
export class CartService {
  private readonly logger = new Logger(CartService.name);
  private readonly operationLocks = new Map<string, Promise<any>>();
  private readonly CART_EXPIRY_DAYS = 7;

  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepository: Repository<CartItem>,
    private readonly dataSource: DataSource,
    private readonly cartCalculationService: CartCalculationService,
    private readonly cartSessionService: CartSessionService,
    private readonly cartInventoryService: CartInventoryService,
    private readonly cartEventService: CartEventService,
    private readonly tenantContextService: TenantContextService,
    private readonly productService: ProductService,
  ) {}

  /**
   * Prevent concurrent modifications to the same cart
   */
  private async withCartLock<T>(
    cartId: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    const lockKey = `cart:${cartId}`;

    // If operation is already in progress, wait for it
    if (this.operationLocks.has(lockKey)) {
      await this.operationLocks.get(lockKey);
    }

    // Create new operation lock
    const operationPromise = operation();
    this.operationLocks.set(lockKey, operationPromise);

    try {
      const result = await operationPromise;
      return result;
    } finally {
      this.operationLocks.delete(lockKey);
    }
  }

  /**
   * Add item to cart with inventory validation
   */
  async addToCart(input: AddToCartInput): Promise<CartOperationResult> {
    try {
      const tenantContext = this.tenantContextService.getTenantContext();
      if (!tenantContext.companyId) {
        throw new BadRequestException('Company context is required');
      }

      const context: AddToCartContext = {
        ...input,
        productId: input.productId,
        companyId: tenantContext.companyId,
        customerId: tenantContext.userId,
        sessionId: input.sessionId,
      };

      return await this.dataSource.transaction(async (manager) => {
        // Get or create cart
        const cart = await this.getOrCreateCart(context, manager);

        // Lock cart for operation
        return await this.withCartLock(cart.id, async () => {
          // Validate product and inventory
          const product = await this.productService.findOne(
            toProductId(input.productId),
          );

          if (!product) {
            throw new NotFoundException('Product not found');
          }

          // Check inventory
          const inventoryCheck =
            await this.cartInventoryService.checkAvailability(
              toProductId(input.productId),
              input.quantity,
              tenantContext.companyId,
            );

          if (!inventoryCheck.available) {
            return {
              success: false,
              error: {
                code: 'INSUFFICIENT_INVENTORY',
                message: `Only ${inventoryCheck.availableQuantity} items available`,
                details: {
                  availableQuantity: inventoryCheck.availableQuantity,
                },
              },
            };
          }

          // Check if item already exists in cart
          let cartItem = await manager.findOne(CartItem, {
            where: {
              cartId: cart.id,
              productId: toProductId(input.productId),
              productVariantId: input.productVariantId,
            },
          });

          if (cartItem) {
            // Update existing item
            cartItem.quantity += input.quantity;
            cartItem.currentPrice = product.price;
            cartItem.priceChanged = cartItem.priceAtAdded !== product.price;
          } else {
            // Create new cart item
            cartItem = manager.create(CartItem, {
              cartId: cart.id,
              productId: toProductId(input.productId),
              productVariantId: input.productVariantId,
              quantity: input.quantity,
              priceAtAdded: product.price,
              currentPrice: product.price,
              taxRateAtAdded:
                await this.cartCalculationService.getProductTaxRate(
                  toProductId(input.productId),
                  tenantContext.companyId,
                ),
              isAvailable: true,
              metadata: input.metadata,
            });
          }

          await manager.save(CartItem, cartItem);

          // Recalculate cart totals
          const updatedCart = await this.recalculateCart(cart, manager);

          // Emit event
          await this.cartEventService.emitCartEvent(
            CartEventType.ITEM_ADDED,
            updatedCart,
            { productId: input.productId, quantity: input.quantity },
          );

          // Save to session if guest cart
          if (cart.sessionId && !cart.customerId) {
            await this.cartSessionService.setSessionCart(
              cart.sessionId,
              tenantContext.companyId,
              updatedCart,
            );
          }

          return {
            success: true,
            cart: updatedCart,
            warnings: this.generateCartWarnings(updatedCart),
          };
        });
      });
    } catch (error) {
      this.logger.error('Failed to add item to cart', {
        input,
        error: error instanceof Error ? error.message : String(error),
      });

      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      throw new InternalServerErrorException('Failed to add item to cart');
    }
  }

  /**
   * Update cart item quantity
   */
  async updateCartItem(
    cartId: string,
    itemId: string,
    quantity: number,
  ): Promise<CartOperationResult> {
    return await this.withCartLock(cartId, async () => {
      return await this.dataSource.transaction(async (manager) => {
        const cart = await manager.findOne(Cart, {
          where: { id: cartId },
          relations: ['items'],
        });

        if (!cart) {
          throw new NotFoundException('Cart not found');
        }

        const cartItem = cart.items.find((item) => item.id === itemId);
        if (!cartItem) {
          throw new NotFoundException('Cart item not found');
        }

        // Check inventory for new quantity
        const inventoryCheck =
          await this.cartInventoryService.checkAvailability(
            cartItem.productId,
            quantity,
            cart.companyId as CompanyId,
          );

        if (!inventoryCheck.available) {
          return {
            success: false,
            error: {
              code: 'INSUFFICIENT_INVENTORY',
              message: `Only ${inventoryCheck.availableQuantity} items available`,
              details: { availableQuantity: inventoryCheck.availableQuantity },
            },
          };
        }

        // Update quantity
        cartItem.quantity = quantity;
        await manager.save(CartItem, cartItem);

        // Recalculate totals
        const updatedCart = await this.recalculateCart(cart, manager);

        // Emit event
        await this.cartEventService.emitCartEvent(
          CartEventType.ITEM_UPDATED,
          updatedCart,
          { itemId, quantity },
        );

        return {
          success: true,
          cart: updatedCart,
        };
      });
    });
  }

  /**
   * Remove item from cart
   */
  async removeFromCart(
    cartId: string,
    itemId: string,
  ): Promise<CartOperationResult> {
    return await this.withCartLock(cartId, async () => {
      return await this.dataSource.transaction(async (manager) => {
        const cart = await manager.findOne(Cart, {
          where: { id: cartId },
          relations: ['items'],
        });

        if (!cart) {
          throw new NotFoundException('Cart not found');
        }

        const cartItem = cart.items.find((item) => item.id === itemId);
        if (!cartItem) {
          throw new NotFoundException('Cart item not found');
        }

        await manager.remove(CartItem, cartItem);

        // Recalculate totals
        const updatedCart = await this.recalculateCart(cart, manager);

        // Emit event
        await this.cartEventService.emitCartEvent(
          CartEventType.ITEM_REMOVED,
          updatedCart,
          { itemId },
        );

        return {
          success: true,
          cart: updatedCart,
        };
      });
    });
  }

  /**
   * Clear all items from cart
   */
  async clearCart(
    cartId: string,
    companyId: CompanyId,
  ): Promise<CartOperationResult> {
    return await this.withCartLock(cartId, async () => {
      return await this.dataSource.transaction(async (manager) => {
        const cart = await manager.findOne(Cart, {
          where: { id: cartId, companyId },
          relations: ['items'],
        });

        if (!cart) {
          throw new NotFoundException('Cart not found');
        }

        // Remove all items
        await manager.delete(CartItem, { cartId: cart.id });

        // Reset cart totals
        cart.subtotal = 0;
        cart.taxAmount = 0;
        cart.shippingAmount = 0;
        cart.discountAmount = 0;
        cart.total = 0;
        cart.items = [];

        const updatedCart = await manager.save(Cart, cart);

        // Emit event
        await this.cartEventService.emitCartEvent(
          CartEventType.CART_CLEARED,
          updatedCart,
        );

        return {
          success: true,
          cart: updatedCart,
        };
      });
    });
  }

  /**
   * Get or create cart for user/session
   */
  async getOrCreateCart(
    context: CartContext,
    manager?: EntityManager,
  ): Promise<Cart> {
    const repo = manager || this.cartRepository;
    const companyId = toCompanyId(context.companyId);
    const organizationId = this.tenantContextService.getOrganizationId();

    let cart: Cart | null = null;

    if (context.customerId) {
      // Find active cart for authenticated user
      if (manager) {
        cart = await manager.findOne(Cart, {
          where: {
            customerId: toUserId(context.customerId),
            companyId,
            status: CartStatus.ACTIVE,
          },
          relations: ['items'],
        });
      } else {
        cart = await (repo as Repository<Cart>).findOne({
          where: {
            customerId: toUserId(context.customerId),
            companyId,
            status: CartStatus.ACTIVE,
          },
          relations: ['items'],
        });
      }
    } else if (context.sessionId) {
      // Find session cart for guest
      if (manager) {
        cart = await manager.findOne(Cart, {
          where: {
            sessionId: context.sessionId,
            companyId,
            status: CartStatus.ACTIVE,
          },
          relations: ['items'],
        });
      } else {
        cart = await (repo as Repository<Cart>).findOne({
          where: {
            sessionId: context.sessionId,
            companyId,
            status: CartStatus.ACTIVE,
          },
          relations: ['items'],
        });
      }
    }

    if (!cart) {
      // Create new cart
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + this.CART_EXPIRY_DAYS);

      const newCart = new Cart();
      newCart.organizationId = organizationId!;
      newCart.companyId = companyId;
      newCart.customerId = context.customerId
        ? toUserId(context.customerId)
        : undefined;
      newCart.sessionId = context.sessionId;
      newCart.status = CartStatus.ACTIVE;
      newCart.expiresAt = expiresAt;
      newCart.currency = 'USD'; // TODO: Get from company settings
      newCart.items = [];

      if (manager) {
        cart = await manager.save(Cart, newCart);
      } else {
        cart = await (repo as Repository<Cart>).save(newCart);
      }

      // Emit cart created event
      await this.cartEventService.emitCartEvent(
        CartEventType.CART_CREATED,
        cart,
      );
    }

    return cart;
  }

  /**
   * Merge guest cart with user cart on login
   */
  async mergeGuestCart(
    sessionId: string,
    userId: UserId,
    companyId: CompanyId,
  ): Promise<CartMergeResult> {
    return await this.dataSource.transaction(async (manager) => {
      // Find guest cart
      const guestCart = await manager.findOne(Cart, {
        where: {
          sessionId,
          companyId,
          status: CartStatus.ACTIVE,
        },
        relations: ['items'],
      });

      if (!guestCart || guestCart.items.length === 0) {
        // No guest cart or empty cart, nothing to merge
        const userCart = await this.getOrCreateCart(
          { customerId: userId, companyId },
          manager,
        );
        return {
          mergedCart: userCart,
          duplicateItems: 0,
          newItems: 0,
          conflicts: [],
        };
      }

      // Find or create user cart
      const userCart = await manager.findOne(Cart, {
        where: {
          customerId: userId,
          companyId,
          status: CartStatus.ACTIVE,
        },
        relations: ['items'],
      });

      if (!userCart) {
        // Convert guest cart to user cart
        guestCart.customerId = userId;
        guestCart.sessionId = undefined;
        const mergedCart = await manager.save(Cart, guestCart);

        await this.cartEventService.emitCartEvent(
          CartEventType.CART_MERGED,
          mergedCart,
        );

        return {
          mergedCart,
          duplicateItems: 0,
          newItems: guestCart.items.length,
          conflicts: [],
        };
      }

      // Merge items
      const conflicts: CartMergeResult['conflicts'] = [];
      let duplicateItems = 0;
      let newItems = 0;

      for (const guestItem of guestCart.items) {
        const existingItem = userCart.items.find(
          (item) =>
            item.productId === guestItem.productId &&
            item.productVariantId === guestItem.productVariantId,
        );

        if (existingItem) {
          // Combine quantities
          const oldQuantity = existingItem.quantity;
          existingItem.quantity += guestItem.quantity;
          await manager.save(CartItem, existingItem);
          duplicateItems++;

          conflicts.push({
            productId: guestItem.productId,
            guestQuantity: guestItem.quantity,
            userQuantity: oldQuantity,
            finalQuantity: existingItem.quantity,
          });
        } else {
          // Move item to user cart
          guestItem.cartId = userCart.id;
          await manager.save(CartItem, guestItem);
          newItems++;
        }
      }

      // Mark guest cart as merged
      guestCart.status = CartStatus.MERGED;
      await manager.save(Cart, guestCart);

      // Recalculate user cart
      const mergedCart = await this.recalculateCart(userCart, manager);

      await this.cartEventService.emitCartEvent(
        CartEventType.CART_MERGED,
        mergedCart,
        { guestCartId: guestCart.id },
      );

      return {
        mergedCart,
        duplicateItems,
        newItems,
        conflicts,
      };
    });
  }

  /**
   * Recalculate cart totals
   */
  private async recalculateCart(
    cart: Cart,
    manager: EntityManager,
  ): Promise<Cart> {
    const totals = await this.cartCalculationService.calculateCartTotals(cart);

    cart.subtotal = totals.subtotal;
    cart.taxAmount = totals.taxAmount;
    cart.shippingAmount = totals.shippingAmount;
    cart.discountAmount = totals.discountAmount;
    cart.total = totals.total;

    return await manager.save(Cart, cart);
  }

  /**
   * Generate warnings for cart
   */
  private generateCartWarnings(cart: Cart): string[] {
    const warnings: string[] = [];

    if (cart.items.length > 20) {
      warnings.push(
        'Cart contains many items. Consider reviewing before checkout.',
      );
    }

    const priceChangedItems = cart.items.filter((item) => item.priceChanged);
    if (priceChangedItems.length > 0) {
      warnings.push(
        `${priceChangedItems.length} item(s) have price changes since added to cart.`,
      );
    }

    const unavailableItems = cart.items.filter((item) => !item.isAvailable);
    if (unavailableItems.length > 0) {
      warnings.push(
        `${unavailableItems.length} item(s) are currently unavailable.`,
      );
    }

    const expiryDate = new Date(cart.expiresAt);
    const daysUntilExpiry = Math.ceil(
      (expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    );
    if (daysUntilExpiry <= 2) {
      warnings.push(`Cart will expire in ${daysUntilExpiry} day(s).`);
    }

    return warnings;
  }

  /**
   * Find cart by ID
   */
  async findById(cartId: string, companyId: CompanyId): Promise<Cart | null> {
    return await this.cartRepository.findOne({
      where: { id: cartId, companyId },
      relations: ['items', 'items.product'],
    });
  }

  /**
   * Find active cart for user
   */
  async findActiveCartForUser(
    userId: UserId,
    companyId: CompanyId,
  ): Promise<Cart | null> {
    return await this.cartRepository.findOne({
      where: {
        customerId: userId,
        companyId,
        status: CartStatus.ACTIVE,
      },
      relations: ['items', 'items.product'],
    });
  }

  /**
   * Find items by cart IDs (for DataLoader)
   */
  async findItemsByCartIds(cartIds: string[]): Promise<CartItem[]> {
    return await this.cartItemRepository.find({
      where: { cartId: In(cartIds) },
      relations: ['product'],
    });
  }

  /**
   * Convert cart to order
   */
  async convertCartToOrder(cartId: string): Promise<void> {
    await this.cartRepository.update(cartId, {
      status: CartStatus.CONVERTED,
    });

    const companyId = this.tenantContextService.getCompanyId();
    if (!companyId) {
      throw new BadRequestException('Company context required');
    }
    const cart = await this.findById(cartId, companyId as CompanyId);
    if (cart) {
      await this.cartEventService.emitCartEvent(
        CartEventType.CART_CONVERTED,
        cart,
      );
    }
  }
}
