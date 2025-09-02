import { Cart } from '../entities/cart.entity';

export interface CartOperationResult<T = Cart> {
  success: boolean;
  cart?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  warnings?: string[];
}

export interface CartInventoryValidation {
  isValid: boolean;
  items: Array<{
    itemId: string;
    productId: string;
    requestedQuantity: number;
    availableQuantity: number;
    available: boolean;
    message?: string;
  }>;
  reservationToken?: string;
}

export interface CartMergeResult {
  mergedCart: Cart;
  duplicateItems: number;
  newItems: number;
  conflicts: Array<{
    productId: string;
    guestQuantity: number;
    userQuantity: number;
    finalQuantity: number;
  }>;
}

export interface CartEventPayload {
  cartId: string;
  customerId?: string;
  sessionId?: string;
  companyId: string;
  eventType: CartEventType;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export enum CartEventType {
  CART_CREATED = 'cart.created',
  ITEM_ADDED = 'cart.item.added',
  ITEM_UPDATED = 'cart.item.updated',
  ITEM_REMOVED = 'cart.item.removed',
  CART_CLEARED = 'cart.cleared',
  CART_ABANDONED = 'cart.abandoned',
  CART_RECOVERED = 'cart.recovered',
  CART_CONVERTED = 'cart.converted',
  CART_MERGED = 'cart.merged',
  CART_EXPIRED = 'cart.expired',
}

export interface CartContext {
  customerId?: string;
  companyId: string;
  sessionId?: string;
}

export interface AddToCartContext extends CartContext {
  productId: string;
  quantity: number;
  productVariantId?: string;
  metadata?: Record<string, any>;
}

export interface UpdateCartItemContext {
  cartId: string;
  itemId: string;
  quantity?: number;
  metadata?: Record<string, any>;
}

export interface CartLockContext {
  cartId: string;
  operation: string;
  userId?: string;
  sessionId?: string;
}
