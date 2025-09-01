import { ObjectType, Field } from '@nestjs/graphql';
import { Cart } from '../entities/cart.entity';
import { CartItem } from '../entities/cart-item.entity';

@ObjectType()
export class CartOperationError {
  @Field()
  code: string;

  @Field()
  message: string;

  @Field(() => String, { nullable: true })
  details?: Record<string, any>;
}

@ObjectType()
export class CartOperationResult {
  @Field()
  success: boolean;

  @Field(() => Cart, { nullable: true })
  cart?: Cart;

  @Field(() => CartOperationError, { nullable: true })
  error?: CartOperationError;

  @Field(() => [String], { nullable: true })
  warnings?: string[];
}

@ObjectType()
export class CartItemOperationResult {
  @Field()
  success: boolean;

  @Field(() => CartItem, { nullable: true })
  cartItem?: CartItem;

  @Field(() => Cart, { nullable: true })
  cart?: Cart;

  @Field(() => CartOperationError, { nullable: true })
  error?: CartOperationError;

  @Field(() => [String], { nullable: true })
  warnings?: string[];
}
