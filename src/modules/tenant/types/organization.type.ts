import { ObjectType, Field, ID, registerEnumType, Int } from '@nestjs/graphql';
import { CompanyType } from './company.type';
import {
  SubscriptionPlan,
  SubscriptionStatus,
} from '../entities/organization.entity';

// Register enums for GraphQL
registerEnumType(SubscriptionPlan, {
  name: 'SubscriptionPlan',
  description: 'Organization subscription plan levels',
});

registerEnumType(SubscriptionStatus, {
  name: 'SubscriptionStatus',
  description: 'Organization subscription status',
});

@ObjectType()
export class OrganizationType {
  @Field(() => ID)
  id: string;

  @Field()
  slug: string;

  @Field()
  name: string;

  @Field()
  email: string;

  @Field(() => SubscriptionPlan)
  subscriptionPlan: SubscriptionPlan;

  @Field(() => SubscriptionStatus)
  subscriptionStatus: SubscriptionStatus;

  @Field({ nullable: true })
  stripeCustomerId?: string;

  @Field({ nullable: true })
  stripeSubscriptionId?: string;

  @Field({ nullable: true })
  trialEndsAt?: Date;

  @Field(() => [CompanyType], { nullable: true })
  companies?: CompanyType[];

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

@ObjectType()
export class OrganizationStatsType {
  @Field(() => Int)
  totalCompanies: number;

  @Field(() => Int)
  activeCompanies: number;

  @Field(() => Int, { nullable: true })
  daysUntilTrialEnds?: number;
}
