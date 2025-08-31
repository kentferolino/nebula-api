import { InputType, Field } from '@nestjs/graphql';
import {
  IsString,
  IsOptional,
  IsPhoneNumber,
  ValidateNested,
  IsDateString,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CustomerPreferencesInput } from './register-customer.input';

@InputType()
export class UpdateCustomerProfileInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  firstName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  lastName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsPhoneNumber(undefined, { message: 'Invalid phone number' })
  phone?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @Field(() => CustomerPreferencesInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => CustomerPreferencesInput)
  preferences?: CustomerPreferencesInput;

  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  marketingOptIn?: boolean;
}
