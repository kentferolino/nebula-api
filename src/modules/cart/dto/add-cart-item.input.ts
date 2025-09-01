import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsUUID, IsInt, Min, IsOptional } from 'class-validator';

@InputType()
export class AddCartItemInput {
  @Field(() => ID)
  @IsUUID()
  productId: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  productVariantId?: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  quantity: number;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  customerId?: string;
}
