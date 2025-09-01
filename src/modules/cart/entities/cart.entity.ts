import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  OneToMany,
  Index,
  VersionColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import {
  Field,
  ObjectType,
  ID,
  registerEnumType,
  Float,
} from '@nestjs/graphql';
import { TenantEntity } from '../../../common/entities/tenant.entity';
import { CartItem } from './cart-item.entity';
import { CustomerProfile } from '../../customer/entities/customer-profile.entity';
import type { UserId } from '../../../common/types/branded-types';

export enum CartStatus {
  ACTIVE = 'active',
  ABANDONED = 'abandoned',
  CONVERTED = 'converted',
  EXPIRED = 'expired',
  MERGED = 'merged',
}

registerEnumType(CartStatus, {
  name: 'CartStatus',
  description: 'The status of a shopping cart',
});

@ObjectType()
@Entity('carts')
@Index(['companyId', 'customerId', 'status'])
@Index(['companyId', 'sessionId', 'status'])
@Index(['expiresAt'])
export class Cart extends TenantEntity {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  declare id: string;

  @Field(() => ID, { nullable: true })
  @Column('uuid', { nullable: true })
  @Index()
  customerId?: UserId;

  @Field({ nullable: true })
  @Column('varchar', { length: 128, nullable: true })
  @Index()
  sessionId?: string;

  @Field(() => CartStatus)
  @Column({
    type: 'enum',
    enum: CartStatus,
    default: CartStatus.ACTIVE,
  })
  status: CartStatus;

  @Field(() => Date)
  @Column('timestamp')
  expiresAt: Date;

  @Field(() => Float)
  @Column('decimal', { precision: 10, scale: 4, default: 0 })
  subtotal: number;

  @Field(() => Float)
  @Column('decimal', { precision: 10, scale: 4, default: 0 })
  taxAmount: number;

  @Field(() => Float)
  @Column('decimal', { precision: 10, scale: 4, default: 0 })
  shippingAmount: number;

  @Field(() => Float)
  @Column('decimal', { precision: 10, scale: 4, default: 0 })
  discountAmount: number;

  @Field(() => Float)
  @Column('decimal', { precision: 10, scale: 4, default: 0 })
  total: number;

  @Field(() => String, { nullable: true })
  @Column('varchar', { length: 3, nullable: true })
  currency?: string;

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
  @Field(() => [CartItem])
  @OneToMany(() => CartItem, (item) => item.cart, {
    cascade: true,
    eager: false,
  })
  items: CartItem[];

  @Field(() => CustomerProfile, { nullable: true })
  @ManyToOne(() => CustomerProfile, { nullable: true })
  @JoinColumn({ name: 'customerId' })
  customer?: CustomerProfile;

  // Virtual fields
  @Field(() => Number)
  get itemCount(): number {
    return this.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  }

  @Field(() => Boolean)
  get isEmpty(): boolean {
    return !this.items || this.items.length === 0;
  }

  @Field(() => Boolean)
  get isExpired(): boolean {
    return new Date() > new Date(this.expiresAt);
  }

  @Field(() => Boolean)
  get isGuest(): boolean {
    return !this.customerId && !!this.sessionId;
  }
}
