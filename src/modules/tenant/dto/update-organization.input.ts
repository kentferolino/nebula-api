import { InputType, Field, PartialType, ID } from '@nestjs/graphql';
import { CreateOrganizationInput } from './create-organization.input';
import { IsUUID } from 'class-validator';

@InputType()
export class UpdateOrganizationInput extends PartialType(
  CreateOrganizationInput,
) {
  @Field(() => ID)
  @IsUUID()
  id: string;
}
