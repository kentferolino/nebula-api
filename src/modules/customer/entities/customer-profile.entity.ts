import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
  OneToMany,
  Index,
  VersionColumn,
} from 'typeorm';
import { ObjectType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsPhoneNumber, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { User } from '../../auth/entities/user.entity';
import { CustomerAddress } from './customer-address.entity';
import type { CompanyId, UserId } from '../../../common/types/branded-types';

export interface CustomerPreferences {
  marketing: {
    email: boolean;
    sms: boolean;
    push: boolean;
  };
  currency: string;
  language: string;
  timezone: string;
}

export enum CustomerStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  BLOCKED = 'blocked',
}

@ObjectType()
@Entity('customer_profiles')
@Index(['userId', 'companyId'], { unique: true })
export class CustomerProfile {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => String)
  @Column('uuid')
  @Index()
  userId: UserId;

  @Field(() => String)
  @Column('uuid')
  @Index()
  companyId: CompanyId;

  @Field(() => String, { nullable: true })
  @Column({ nullable: true })
  @IsOptional()
  @IsPhoneNumber(undefined, { message: 'Invalid phone number format' })
  phone?: string;

  @Field(() => String, { nullable: true })
  @Column({ type: 'jsonb', default: {} })
  @ValidateNested()
  @Type(() => Object)
  preferences: CustomerPreferences;

  @Field(() => Date, { nullable: true })
  @Column({ type: 'date', nullable: true })
  dateOfBirth?: Date;

  @Field(() => Boolean)
  @Column({ default: true })
  marketingOptIn: boolean;

  @Field(() => String)
  @Column({
    type: 'enum',
    enum: CustomerStatus,
    default: CustomerStatus.ACTIVE,
  })
  status: CustomerStatus;

  // @Field(() => User) // TODO: Map to UserType when needed for GraphQL
  @OneToOne(() => User, { onDelete: 'CASCADE', eager: false })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Field(() => [CustomerAddress])
  @OneToMany(() => CustomerAddress, (address) => address.customerProfile, {
    cascade: ['insert', 'update'],
  })
  addresses: CustomerAddress[];

  @VersionColumn()
  version: number;

  @Field(() => Date)
  @CreateDateColumn()
  createdAt: Date;

  @Field(() => Date)
  @UpdateDateColumn()
  updatedAt: Date;
}
