import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
class OrganizationBasicType {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;

  @Field()
  subscriptionPlan: string;
}

@ObjectType()
export class CompanyType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  organizationId: string;

  @Field()
  code: string;

  @Field()
  name: string;

  @Field()
  currency: string;

  @Field()
  timezone: string;

  @Field({ nullable: true })
  logoUrl?: string;

  @Field({ nullable: true })
  website?: string;

  @Field()
  isActive: boolean;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

@ObjectType()
export class CompanyStatsType {
  @Field()
  isActive: boolean;

  @Field(() => Int)
  daysSinceCreation: number;

  @Field(() => OrganizationBasicType)
  organization: OrganizationBasicType;
}
