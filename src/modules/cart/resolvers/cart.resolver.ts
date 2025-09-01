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
import {
  isAuthenticatedContext,
  hasCartId,
  hasProductVariantId,
} from '../guards/type-guards';
import { toUserId } from '../../../common/types/branded-types';

@Resolver(() => Cart)
@UseGuards(JwtAuthGuard)
export class CartResolver {
  constructor(private readonly cartService: CartService) {}

  @Query(() => Cart, { nullable: true })
  async activeCart(
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<Cart | null> {
    if (!isAuthenticatedContext(tenantContext)) {
      return null;
    }
    const customerId = tenantContext.userId;
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    // For active cart, we just find existing cart, not create
    const cart = await this.cartService.findActiveCartForUser(
      toUserId(customerId),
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
    const customerId =
      input.customerId ||
      (isAuthenticatedContext(tenantContext) ? tenantContext.userId : null);
    if (!customerId) {
      throw new Error('Customer ID required');
    }
    const cart = await this.cartService.findActiveCartForUser(
      toUserId(customerId),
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

    // Determine customer ID
    const customerId =
      input.customerId ||
      (isAuthenticatedContext(tenantContext) ? tenantContext.userId : null);
    if (!customerId) {
      throw new Error('Customer ID required');
    }

    // Check if cartId is provided (using type guard)
    let cartId: string;
    if (hasCartId(input)) {
      cartId = input.cartId;
    } else {
      // If no cartId provided, get or create cart first
      const cart = await this.cartService.getOrCreateCart({
        customerId: toUserId(customerId),
        companyId: tenantContext.companyId,
      });
      cartId = cart.id;
    }

    const result = await this.cartService.addToCart({
      ...input,
      cartId,
      context: {
        customerId: toUserId(customerId),
        companyId: tenantContext.companyId,
        productId: input.productId,
        quantity: input.quantity,
        productVariantId: hasProductVariantId(input)
          ? input.productVariantId
          : undefined,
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
    if (!isAuthenticatedContext(tenantContext)) {
      throw new Error('Must be authenticated to merge cart');
    }
    const customerId = tenantContext.userId;
    if (!tenantContext.companyId) {
      throw new Error('Company context required');
    }
    const result = await this.cartService.mergeGuestCart(
      sessionId,
      toUserId(customerId),
      tenantContext.companyId,
    );
    return result.mergedCart;
  }
}
