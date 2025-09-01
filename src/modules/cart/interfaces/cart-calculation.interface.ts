export interface CartTotals {
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  total: number;
  currency: string;
  itemCount: number;
}

export interface CartItemCalculation {
  itemId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
}

export interface TaxCalculationContext {
  companyId: string;
  shippingAddress?: {
    country: string;
    state?: string;
    postalCode?: string;
  };
  taxExempt?: boolean;
}

export interface ShippingCalculationContext {
  companyId: string;
  items: Array<{
    productId: string;
    quantity: number;
    weight?: number;
    dimensions?: {
      length: number;
      width: number;
      height: number;
    };
  }>;
  shippingAddress?: {
    country: string;
    state?: string;
    postalCode?: string;
  };
  shippingMethod?: string;
}

export interface DiscountCalculationContext {
  companyId: string;
  customerId?: string;
  couponCode?: string;
  items: CartItemCalculation[];
  subtotal: number;
}

export interface PriceChangeNotification {
  itemId: string;
  productId: string;
  productName: string;
  oldPrice: number;
  newPrice: number;
  difference: number;
  percentageChange: number;
}
