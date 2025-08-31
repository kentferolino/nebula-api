import { InputType, Field } from '@nestjs/graphql';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsEnum,
  MaxLength,
  IsPostalCode,
  IsPhoneNumber,
} from 'class-validator';
import { AddressType } from '../entities/customer-address.entity';

@InputType()
export class CreateAddressInput {
  @Field(() => AddressType, { defaultValue: AddressType.BOTH })
  @IsEnum(AddressType)
  type: AddressType;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  firstName: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  lastName: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  company?: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  street: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  street2?: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  city: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  state: string;

  @Field()
  @IsNotEmpty()
  @IsPostalCode('any')
  postalCode: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(2)
  country: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsPhoneNumber(undefined)
  phone?: string;

  @Field({ defaultValue: false })
  @IsBoolean()
  isDefault: boolean;
}
