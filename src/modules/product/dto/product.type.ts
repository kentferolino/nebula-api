import { ObjectType, Field, ID, Float } from '@nestjs/graphql';

@ObjectType()
export class ProductType {
  @Field(() => ID)
  id: string;

  @Field()
  sku: string;

  @Field()
  name: string;

  @Field({ nullable: true })
  description?: string;

  @Field(() => Float)
  price: number;

  @Field(() => Float, { nullable: true })
  cost?: number;

  @Field()
  status: string;

  @Field({ nullable: true })
  categoryId?: string;

  @Field()
  trackInventory: boolean;

  @Field({ nullable: true })
  imageUrl?: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

@ObjectType()
export class ProductVariantType {
  @Field(() => ID)
  id: string;

  @Field()
  productId: string;

  @Field()
  sku: string;

  @Field()
  name: string;

  @Field(() => Float)
  price: number;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
