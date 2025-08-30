import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  OneToOne,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  JoinColumn,
} from 'typeorm';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsOptional,
  IsObject,
  IsInt,
  Min,
  IsPositive,
} from 'class-validator';
import type { CompanyId } from '../../../common/types/branded-types';
import { Product } from './product.entity';
import { InventoryItem } from './inventory-item.entity';

@Entity('product_variants')
@Index(['companyId', 'sku'], { unique: true })
@Index(['productId'])
@Index(['companyId'])
export class ProductVariant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @IsNotEmpty()
  productId: string;

  @Column('uuid')
  @IsNotEmpty()
  companyId: CompanyId;

  @Column({ length: 100 })
  @IsNotEmpty()
  @IsString()
  sku: string;

  @Column({ length: 255, nullable: true })
  @IsOptional()
  @IsString()
  name?: string;

  @Column({ type: 'jsonb', default: {} })
  @IsObject()
  options: Record<string, string> = {};

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  compareAtPrice?: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;

  @Column({ type: 'decimal', precision: 10, scale: 3, nullable: true })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  weight?: number;

  @Column({ length: 500, nullable: true })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @Column({ type: 'int', default: 0 })
  @IsInt()
  @Min(0)
  position: number = 0;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Product, (product) => product.variants, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'productId' })
  product: Product;

  @OneToOne(() => InventoryItem, (inventory) => inventory.variant, {
    cascade: true,
  })
  inventory?: InventoryItem;
}
