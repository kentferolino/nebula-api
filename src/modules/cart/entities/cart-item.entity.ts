import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  Index,
  VersionColumn,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Field, ObjectType, ID, Int, Float } from '@nestjs/graphql';
import { Min } from 'class-validator';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Cart } from './cart.entity';
import { Product } from '../../product/entities/product.entity';
import { ProductVariant } from '../../product/entities/product-variant.entity';
import {
  ProductType,
  ProductVariantType,
} from '../../product/dto/product.type';
import type { ProductId } from '../../../common/types/branded-types';

@ObjectType()
@Entity('cart_items')
@Unique(['cartId', 'productId', 'productVariantId'])
@Index(['cartId'])
@Index(['productId'])
export class CartItem extends BaseEntity {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  declare id: string;

  @Field(() => ID)
  @Column('uuid')
  @Index()
  cartId: string;

  @Field(() => ID)
  @Column('uuid')
  @Index()
  productId: ProductId;

  @Field(() => ID, { nullable: true })
  @Column('uuid', { nullable: true })
  productVariantId?: string;

  @Field(() => Int)
  @Column('int', { default: 1 })
  @Min(1)
  quantity: number;

  @Field(() => Float)
  @Column('decimal', { precision: 10, scale: 4 })
  priceAtAdded: number;

  @Field(() => Float, { nullable: true })
  @Column('decimal', { precision: 10, scale: 4, nullable: true })
  currentPrice?: number;

  @Field(() => Float)
  @Column('decimal', { precision: 5, scale: 4, default: 0 })
  taxRateAtAdded: number;

  @Field(() => Float)
  @Column('decimal', { precision: 5, scale: 4, default: 0 })
  discountPercentage: number;

  @Field()
  @Column('boolean', { default: false })
  priceChanged: boolean;

  @Field()
  @Column('boolean', { default: false })
  isAvailable: boolean;

  @Field({ nullable: true })
  @Column('varchar', { length: 255, nullable: true })
  unavailableReason?: string;

  @Column('jsonb', { nullable: true })
  metadata?: Record<string, any>;

  @Field()
  @VersionColumn()
  version: number;

  @Field(() => Date)
  @CreateDateColumn()
  declare createdAt: Date;

  @Field(() => Date)
  @UpdateDateColumn()
  declare updatedAt: Date;

  // Relations
  @ManyToOne(() => Cart, (cart) => cart.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'cartId' })
  cart: Cart;

  @Field(() => ProductType)
  @ManyToOne(() => Product, { eager: true })
  @JoinColumn({ name: 'productId' })
  product: Product;

  @Field(() => ProductVariantType, { nullable: true })
  @ManyToOne(() => ProductVariant, { nullable: true })
  @JoinColumn({ name: 'productVariantId' })
  productVariant?: ProductVariant;

  // Virtual fields
  @Field(() => Float)
  get subtotal(): number {
    return this.priceAtAdded * this.quantity;
  }

  @Field(() => Float)
  get taxAmount(): number {
    return this.subtotal * this.taxRateAtAdded;
  }

  @Field(() => Float)
  get discountAmount(): number {
    return this.subtotal * (this.discountPercentage / 100);
  }

  @Field(() => Float)
  get total(): number {
    return this.subtotal + this.taxAmount - this.discountAmount;
  }

  @Field(() => Float, { nullable: true })
  get priceDifference(): number | null {
    if (!this.currentPrice) return null;
    return this.currentPrice - this.priceAtAdded;
  }

  @Field(() => Float, { nullable: true })
  get priceDifferencePercentage(): number | null {
    if (!this.currentPrice || this.priceAtAdded === 0) return null;
    return ((this.currentPrice - this.priceAtAdded) / this.priceAtAdded) * 100;
  }
}
