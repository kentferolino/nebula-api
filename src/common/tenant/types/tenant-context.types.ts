import { UserRole } from '../../decorators/roles.decorator';

// Branded types for type safety
export type OrganizationId = string & { readonly __brand: 'OrganizationId' };
export type CompanyId = string & { readonly __brand: 'CompanyId' };
export type UserId = string & { readonly __brand: 'UserId' };

// Strict tenant context interface (non-nullable)
export interface ITenantContext {
  readonly organizationId: OrganizationId;
  readonly companyId: CompanyId;
  readonly userId: UserId;
  readonly role: UserRole;
}

// Optional tenant context for super admin operations
export interface IOptionalTenantContext {
  readonly organizationId?: OrganizationId;
  readonly companyId?: CompanyId;
  readonly userId: UserId;
  readonly role: UserRole;
}

// System context for background jobs
export interface ISystemContext {
  readonly type: 'system' | 'tenant';
  readonly organizationId?: OrganizationId;
  readonly companyId?: CompanyId;
  readonly userId?: UserId;
  readonly systemOperation?: string;
}

// Request with tenant context
export interface IRequestWithTenant extends Request {
  readonly tenantContext: ITenantContext;
  readonly user: {
    id: string;
    email: string;
    role: UserRole;
    organizationId?: string;
    companyId?: string;
  };
}

// GraphQL context with tenant
export interface IGraphQLContextWithTenant {
  req: IRequestWithTenant;
  res: Response;
  tenantContext: ITenantContext;
  user: IRequestWithTenant['user'];
}

// Type guards
export function isTenantContext(obj: unknown): obj is ITenantContext {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    typeof (obj as ITenantContext).organizationId === 'string' &&
    typeof (obj as ITenantContext).companyId === 'string' &&
    typeof (obj as ITenantContext).userId === 'string' &&
    typeof (obj as ITenantContext).role === 'string'
  );
}

export function isSystemContext(obj: unknown): obj is ISystemContext {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'type' in obj &&
    ((obj as ISystemContext).type === 'system' ||
      (obj as ISystemContext).type === 'tenant')
  );
}

// Helper functions to create branded types
export function toOrganizationId(id: string): OrganizationId {
  return id as OrganizationId;
}

export function toCompanyId(id: string): CompanyId {
  return id as CompanyId;
}

export function toUserId(id: string): UserId {
  return id as UserId;
}
