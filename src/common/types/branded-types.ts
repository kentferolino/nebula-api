// Re-export branded types from tenant context
export type {
  OrganizationId,
  CompanyId,
  UserId,
} from '../tenant/types/tenant-context.types';

// Re-export conversion functions
export {
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../tenant/types/tenant-context.types';

// Additional branded types for domain entities
export type ProductId = string & { readonly __brand: 'ProductId' };
export type CartId = string & { readonly __brand: 'CartId' };
export type CartItemId = string & { readonly __brand: 'CartItemId' };
export type CustomerId = string & { readonly __brand: 'CustomerId' };
export type OrderId = string & { readonly __brand: 'OrderId' };

// Conversion functions for domain entities
export const toProductId = (id: string): ProductId => id as ProductId;
export const toCartId = (id: string): CartId => id as CartId;
export const toCartItemId = (id: string): CartItemId => id as CartItemId;
export const toCustomerId = (id: string): CustomerId => id as CustomerId;
export const toOrderId = (id: string): OrderId => id as OrderId;
