import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  OneToOne,
  UpdateDateColumn,
  Index,
  JoinColumn,
  Check,
} from 'typeorm';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  Min,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  Validate,
  ValidationArguments,
} from 'class-validator';
import type { CompanyId } from '../../../common/types/branded-types';
import { Product } from './product.entity';
import { ProductVariant } from './product-variant.entity';

@ValidatorConstraint({ name: 'exclusiveProductOrVariant', async: false })
export class ExclusiveProductOrVariantValidator
  implements ValidatorConstraintInterface
{
  validate(_value: any, args: ValidationArguments) {
    const object = args.object as any;
    const hasProduct = object.productId != null && object.productId !== '';
    const hasVariant = object.variantId != null && object.variantId !== '';

    // Must have exactly one of the two
    return (hasProduct && !hasVariant) || (!hasProduct && hasVariant);
  }

  defaultMessage() {
    return 'Must have either productId or variantId, but not both';
  }
}

@Entity('inventory_items')
@Index(['companyId'])
@Index(['productId'])
@Index(['variantId'])
@Check(
  `("productId" IS NOT NULL AND "variantId" IS NULL) OR ("productId" IS NULL AND "variantId" IS NOT NULL)`,
)
export class InventoryItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  @IsOptional()
  productId?: string;

  @Column({ type: 'uuid', nullable: true })
  @IsOptional()
  variantId?: string;

  @Column('uuid')
  @IsNotEmpty()
  @Validate(ExclusiveProductOrVariantValidator)
  companyId: CompanyId;

  @Column({ type: 'int', default: 0 })
  @IsNumber()
  @Min(0)
  quantityAvailable: number = 0;

  @Column({ type: 'int', default: 0 })
  @IsNumber()
  @Min(0)
  quantityReserved: number = 0;

  @Column({ type: 'int', default: 0 })
  @IsNumber()
  @Min(0)
  quantityIncoming: number = 0;

  @Column({ type: 'int', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  reorderPoint?: number;

  @Column({ type: 'int', nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  reorderQuantity?: number;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToOne(() => Product, (product) => product.inventory, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'productId' })
  product?: Product;

  @OneToOne(() => ProductVariant, (variant) => variant.inventory, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'variantId' })
  variant?: ProductVariant;
}
