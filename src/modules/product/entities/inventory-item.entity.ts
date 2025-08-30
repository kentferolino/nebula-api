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
  Validate,
} from 'class-validator';
import type { CompanyId } from '../../../common/types/branded-types';
import { Product } from './product.entity';
import { ProductVariant } from './product-variant.entity';
import { InventoryItemValidator } from '../validators/inventory-item.validator';

@Entity('inventory_items')
@Index(['companyId'])
@Index(['productId'])
@Index(['variantId'])
@Check(
  `("productId" IS NOT NULL AND "variantId" IS NULL) OR ("productId" IS NULL AND "variantId" IS NOT NULL)`,
)
// @Validate(InventoryItemValidator) // Validation is done at property level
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
