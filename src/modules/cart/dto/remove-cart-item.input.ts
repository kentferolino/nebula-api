import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class RemoveCartItemInput {
  @Field(() => ID)
  @IsUUID()
  cartId: string;

  @Field(() => ID)
  @IsUUID()
  productId: string;
}
