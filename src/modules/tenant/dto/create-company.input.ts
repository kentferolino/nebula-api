import { InputType, Field, ID } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Length,
  Matches,
} from 'class-validator';

@InputType()
export class CreateCompanyInput {
  @Field(() => ID)
  @IsUUID()
  organizationId: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @Length(2, 50)
  @Matches(/^[A-Z0-9-]+$/i, {
    message: 'Code must contain only letters, numbers, and hyphens',
  })
  code: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @Length(2, 100)
  name: string;

  @Field({ defaultValue: 'USD' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @Field({ defaultValue: 'UTC' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUrl()
  website?: string;
}
