import { InputType, Field, Int, ID } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsUUID,
  IsPositive,
  IsOptional,
  IsString,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { AddToCartContext } from '../interfaces/cart-operation.interface';

@InputType()
export class AddToCartInput {
  @Field(() => ID)
  @IsNotEmpty()
  @IsUUID()
  cartId: string;

  @Field(() => ID)
  @IsNotEmpty()
  @IsUUID()
  productId: string;

  @Field(() => Int)
  @IsPositive()
  @Type(() => Number)
  quantity: number;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  productVariantId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  sessionId?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @IsOptional()
  context?: AddToCartContext;
}
