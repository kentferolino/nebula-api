import { ITenantContext } from '../../../common/tenant/interfaces/tenant-context.interface';
import { UserId } from '../../../common/types/branded-types';
import { AddCartItemInput } from '../dto/add-cart-item.input';

/**
 * Type guard for authenticated tenant context with userId
 */
export interface AuthenticatedTenantContext extends ITenantContext {
  userId: UserId;
}

export function isAuthenticatedContext(
  context: ITenantContext,
): context is AuthenticatedTenantContext {
  return (
    context !== null &&
    typeof context === 'object' &&
    'userId' in context &&
    typeof context.userId === 'string' &&
    context.userId.length > 0
  );
}

/**
 * Type guard for cart input with cartId
 */
export interface CartInputWithId extends AddCartItemInput {
  cartId: string;
}

export function hasCartId(input: any): input is CartInputWithId {
  return (
    input !== null &&
    typeof input === 'object' &&
    'cartId' in input &&
    typeof input.cartId === 'string' &&
    input.cartId.length > 0
  );
}

/**
 * Type guard for input with product variant ID
 */
export interface InputWithProductVariantId extends AddCartItemInput {
  productVariantId: string;
}

export function hasProductVariantId(
  input: any,
): input is InputWithProductVariantId {
  return (
    input !== null &&
    typeof input === 'object' &&
    'productVariantId' in input &&
    typeof input.productVariantId === 'string' &&
    input.productVariantId.length > 0
  );
}

/**
 * Type guard for checking if an object has a specific property
 */
export function hasProperty<T extends object, K extends PropertyKey>(
  obj: T,
  key: K,
): obj is T & Record<K, unknown> {
  return key in obj;
}

/**
 * Type guard for non-null values
 */
export function isNotNull<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

/**
 * Type guard for validating UUID format
 */
export function isValidUUID(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
}
