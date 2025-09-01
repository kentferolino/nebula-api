import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Cart } from '../entities/cart.entity';
import { CartService } from '../services/cart.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { TenantContext } from '../../../common/tenant/decorators/tenant-context.decorator';
import type { ITenantContext } from '../../../common/tenant/interfaces/tenant-context.interface';
import { CreateCartInput } from '../dto/create-cart.input';
import { AddCartItemInput } from '../dto/add-cart-item.input';
import { RemoveCartItemInput } from '../dto/remove-cart-item.input';

@Resolver(() => Cart)
@UseGuards(JwtAuthGuard)
export class CartResolver {
  constructor(private readonly cartService: CartService) {}

  @Query(() => Cart, { nullable: true })
  async activeCart(
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<Cart | null> {
    const customerId = (tenantContext as any).userId;
    if (!customerId) {
      return null;
    }
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    // For active cart, we just find existing cart, not create
    const cart = await this.cartService.findActiveCartForUser(
      customerId,
      tenantContext.companyId,
    );
    return cart;
  }

  @Query(() => Cart, { nullable: true })
  async cart(
    @Args('id', { type: () => ID }) id: string,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<Cart | null> {
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    return this.cartService.findById(id, tenantContext.companyId);
  }

  @Mutation(() => Cart)
  async createCart(
    @Args('input') input: CreateCartInput,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<Cart> {
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    // Create cart as part of first add to cart action
    const cart = await this.cartService.findActiveCartForUser(
      input.customerId || (tenantContext as any).userId,
      tenantContext.companyId,
    );
    return cart || new Cart(); // Return empty cart if none exists
  }

  @Mutation(() => Cart)
  async addToCart(
    @Args('input') input: AddCartItemInput,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<Cart> {
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    // If no cartId provided, get or create cart first
    let cartId = (input as any).cartId;
    if (!cartId) {
      const cart = await this.cartService.getOrCreateCart({
        customerId: input.customerId || (tenantContext as any).userId,
        companyId: tenantContext.companyId,
      });
      cartId = cart.id;
    }
    const result = await this.cartService.addToCart({
      ...input,
      cartId,
      context: {
        customerId: input.customerId || (tenantContext as any).userId,
        companyId: tenantContext.companyId,
        productId: input.productId,
        quantity: input.quantity,
        productVariantId: (input as any).productVariantId,
      },
    });
    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'Failed to add item to cart');
    }
    return result.data;
  }

  @Mutation(() => Cart)
  async removeFromCart(
    @Args('input') input: RemoveCartItemInput,
  ): Promise<Cart> {
    const result = await this.cartService.removeFromCart(
      input.cartId,
      input.productId,
    );
    if (!result.success || !result.data) {
      throw new Error(
        result.error?.message || 'Failed to remove item from cart',
      );
    }
    return result.data;
  }

  @Mutation(() => Cart)
  async clearCart(
    @Args('cartId', { type: () => ID }) cartId: string,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<Cart> {
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    const result = await this.cartService.clearCart(
      cartId,
      tenantContext.companyId,
    );
    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'Failed to clear cart');
    }
    return result.data;
  }

  @Mutation(() => Cart)
  async mergeGuestCart(
    @Args('sessionId') sessionId: string,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<Cart> {
    const customerId = (tenantContext as any).userId;
    if (!customerId) {
      throw new Error('Must be authenticated to merge cart');
    }
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    const result = await this.cartService.mergeGuestCart(
      sessionId,
      customerId,
      tenantContext.companyId,
    );
    return result.mergedCart;
  }
}
