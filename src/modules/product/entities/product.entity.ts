import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  OneToMany,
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
  IsEnum,
  IsBoolean,
  IsOptional,
  IsArray,
  Min,
  Max,
  IsObject,
  IsPositive,
} from 'class-validator';
import type {
  OrganizationId,
  CompanyId,
} from '../../../common/types/branded-types';
import { Category } from './category.entity';
import { ProductVariant } from './product-variant.entity';
import { InventoryItem } from './inventory-item.entity';

export enum ProductStatus {
  ACTIVE = 'active',
  DRAFT = 'draft',
  ARCHIVED = 'archived',
}

@Entity('products')
@Index(['companyId', 'sku'], { unique: true })
@Index(['organizationId'])
@Index(['companyId'])
@Index(['categoryId'])
@Index(['status'])
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  @IsNotEmpty()
  organizationId: OrganizationId;

  @Column('uuid')
  @IsNotEmpty()
  companyId: CompanyId;

  @Column({ length: 100 })
  @IsNotEmpty()
  @IsString()
  sku: string;

  @Column({ length: 255 })
  @IsNotEmpty()
  @IsString()
  name: string;

  @Column({ type: 'text', nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  @Column({ type: 'uuid', nullable: true })
  @IsOptional()
  categoryId?: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  @IsNumber()
  @Min(0)
  price: number;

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

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  @IsNumber()
  @Min(0)
  @Max(100)
  taxRate: number = 0;

  @Column({ type: 'decimal', precision: 10, scale: 3, nullable: true })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  weight?: number;

  @Column({ length: 10, default: 'kg' })
  @IsString()
  weightUnit: string = 'kg';

  @Column({ default: true })
  @IsBoolean()
  trackInventory: boolean = true;

  @Column({ default: false })
  @IsBoolean()
  allowBackorder: boolean = false;

  @Column({
    type: 'enum',
    enum: ProductStatus,
    default: ProductStatus.DRAFT,
  })
  @IsEnum(ProductStatus)
  status: ProductStatus = ProductStatus.DRAFT;

  @Column({ type: 'jsonb', default: [] })
  @IsArray()
  images: string[] = [];

  @Column({ type: 'jsonb', default: {} })
  @IsObject()
  metadata: Record<string, unknown> = {};

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Category, (category) => category.products, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'categoryId' })
  category?: Category;

  @OneToMany(() => ProductVariant, (variant) => variant.product, {
    cascade: true,
  })
  variants: ProductVariant[] = [];

  @OneToOne(() => InventoryItem, (inventory) => inventory.product, {
    cascade: true,
  })
  inventory?: InventoryItem;
}
