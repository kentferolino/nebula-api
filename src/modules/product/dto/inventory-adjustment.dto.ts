import { InputType, Field, Int, ID } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsOptional,
  IsEnum,
} from 'class-validator';

export enum AdjustmentType {
  SALE = 'sale',
  RETURN = 'return',
  DAMAGE = 'damage',
  RECOUNT = 'recount',
  RECEIVED = 'received',
  MANUAL = 'manual',
}

@InputType()
export class InventoryAdjustmentDto {
  @Field(() => ID)
  @IsNotEmpty()
  @IsString()
  inventoryItemId: string;

  @Field(() => Int)
  @IsNotEmpty()
  @IsNumber()
  quantityChange: number;

  @Field(() => AdjustmentType)
  @IsNotEmpty()
  @IsEnum(AdjustmentType)
  adjustmentType: AdjustmentType;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  notes?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  referenceId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  referenceType?: string;
}

@InputType()
export class BulkInventoryAdjustmentDto {
  @Field(() => [InventoryAdjustmentDto])
  adjustments: InventoryAdjustmentDto[];
}
