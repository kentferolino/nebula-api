import { Resolver, ResolveField, Parent } from '@nestjs/graphql';
import { CartItem } from '../entities/cart-item.entity';
import { Product } from '../../product/entities/product.entity';
import { ProductVariant } from '../../product/entities/product-variant.entity';
import { ProductService } from '../../product/services/product.service';

@Resolver(() => CartItem)
export class CartItemResolver {
  constructor(private readonly productService: ProductService) {}

  @ResolveField(() => Product)
  async product(@Parent() cartItem: CartItem): Promise<Product> {
    const product = await this.productService.findOne(cartItem.productId);
    if (!product) {
      throw new Error(`Product ${cartItem.productId} not found`);
    }
    return product;
  }

  @ResolveField(() => ProductVariant, { nullable: true })
  async productVariant(@Parent() cartItem: CartItem): Promise<ProductVariant | null> {
    if (!cartItem.productVariantId) {
      return null;
    }
    // TODO: Implement variant lookup when ProductService has findVariant method
    return null;
  }
}