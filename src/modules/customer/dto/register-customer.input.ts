import { InputType, Field } from '@nestjs/graphql';
import {
  IsEmail,
  IsString,
  MinLength,
  Matches,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  ValidateNested,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';

@InputType()
export class CustomerPreferencesInput {
  @Field(() => Boolean, { defaultValue: true })
  @IsBoolean()
  emailMarketing: boolean;

  @Field(() => Boolean, { defaultValue: false })
  @IsBoolean()
  smsMarketing: boolean;

  @Field(() => Boolean, { defaultValue: false })
  @IsBoolean()
  pushNotifications: boolean;

  @Field(() => String, { defaultValue: 'USD' })
  @IsString()
  currency: string;

  @Field(() => String, { defaultValue: 'en' })
  @IsString()
  language: string;

  @Field(() => String, { defaultValue: 'America/New_York' })
  @IsString()
  timezone: string;
}

@InputType()
export class RegisterCustomerInput {
  @Field()
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  @Field()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      'Password must contain uppercase, lowercase, number and special character',
  })
  password: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  lastName: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsPhoneNumber(undefined, { message: 'Invalid phone number' })
  phone?: string;

  @Field(() => CustomerPreferencesInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => CustomerPreferencesInput)
  preferences?: CustomerPreferencesInput;

  @Field(() => Boolean, { defaultValue: true })
  @IsBoolean()
  marketingOptIn: boolean;
}
