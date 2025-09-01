import { ObjectType, Field, Float, Int } from '@nestjs/graphql';

@ObjectType()
export class CartTotalsResponse {
  @Field(() => Float)
  subtotal: number;

  @Field(() => Float)
  taxAmount: number;

  @Field(() => Float)
  shippingAmount: number;

  @Field(() => Float)
  discountAmount: number;

  @Field(() => Float)
  total: number;

  @Field()
  currency: string;

  @Field(() => Int)
  itemCount: number;

  @Field(() => [PriceChangeNotification], { nullable: true })
  priceChanges?: PriceChangeNotification[];
}

@ObjectType()
export class PriceChangeNotification {
  @Field()
  itemId: string;

  @Field()
  productId: string;

  @Field()
  productName: string;

  @Field(() => Float)
  oldPrice: number;

  @Field(() => Float)
  newPrice: number;

  @Field(() => Float)
  difference: number;

  @Field(() => Float)
  percentageChange: number;
}
