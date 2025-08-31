import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsEnum,
  MaxLength,
  IsPostalCode,
} from 'class-validator';
import { CustomerProfile } from './customer-profile.entity';
import type { CompanyId } from '../../../common/types/branded-types';

export enum AddressType {
  BILLING = 'billing',
  SHIPPING = 'shipping',
  BOTH = 'both',
}

registerEnumType(AddressType, {
  name: 'AddressType',
  description: 'Type of customer address',
});

@ObjectType()
@Entity('customer_addresses')
@Index(['customerProfileId', 'companyId'])
@Index(['companyId', 'isDefault'])
export class CustomerAddress {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field(() => String)
  @Column('uuid')
  customerProfileId: string;

  @Field(() => String)
  @Column('uuid')
  @Index()
  companyId: CompanyId;

  @Field(() => AddressType)
  @Column({
    type: 'enum',
    enum: AddressType,
    default: AddressType.BOTH,
  })
  @IsEnum(AddressType)
  type: AddressType;

  @Field(() => String, { nullable: true })
  @Column({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;

  @Field(() => String)
  @Column()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  firstName: string;

  @Field(() => String)
  @Column()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  lastName: string;

  @Field(() => String, { nullable: true })
  @Column({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  company?: string;

  @Field(() => String)
  @Column()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  street: string;

  @Field(() => String, { nullable: true })
  @Column({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  street2?: string;

  @Field(() => String)
  @Column()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  city: string;

  @Field(() => String)
  @Column()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  state: string;

  @Field(() => String)
  @Column()
  @IsNotEmpty()
  @IsPostalCode('any')
  postalCode: string;

  @Field(() => String)
  @Column({ length: 2 })
  @IsNotEmpty()
  @IsString()
  @MaxLength(2)
  country: string;

  @Field(() => String, { nullable: true })
  @Column({ nullable: true })
  @IsOptional()
  @IsString()
  phone?: string;

  @Field(() => Boolean)
  @Column({ default: false })
  @IsBoolean()
  isDefault: boolean;

  @Field(() => Boolean)
  @Column({ default: true })
  @IsBoolean()
  isActive: boolean;

  @Field(() => CustomerProfile)
  @ManyToOne(() => CustomerProfile, (profile) => profile.addresses, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'customerProfileId' })
  customerProfile: CustomerProfile;

  @Field(() => Date)
  @CreateDateColumn()
  createdAt: Date;

  @Field(() => Date)
  @UpdateDateColumn()
  updatedAt: Date;
}
