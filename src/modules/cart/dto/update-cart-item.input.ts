import { InputType, Field, Int, ID } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsUUID,
  IsPositive,
  IsOptional,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

@InputType()
export class UpdateCartItemInput {
  @Field(() => ID)
  @IsNotEmpty()
  @IsUUID()
  itemId: string;

  @Field(() => Int)
  @IsPositive()
  @Min(1)
  @Type(() => Number)
  quantity: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  metadata?: Record<string, any>;
}

@InputType()
export class UpdateMultipleCartItemsInput {
  @Field(() => [UpdateCartItemInput])
  items: UpdateCartItemInput[];
}
