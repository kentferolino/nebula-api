import { SetMetadata, applyDecorators, UseGuards } from '@nestjs/common';
import { TenantGuard } from '../guards/tenant.guard';

export interface TenantScopeOptions {
  requireCompany?: boolean;
  allowCrossOrganization?: boolean;
}

/**
 * Decorator to enforce tenant scope on a method or class
 * Automatically applies TenantGuard and sets metadata for tenant filtering
 */
export const TenantScope = (options: TenantScopeOptions = {}) => {
  const { requireCompany = true, allowCrossOrganization = false } = options;

  return applyDecorators(
    UseGuards(TenantGuard),
    SetMetadata('tenant-scope-options', {
      requireCompany,
      allowCrossOrganization,
    }),
    SetMetadata('require-tenant', true),
  );
};

/**
 * Allow cross-tenant access for super admins
 */
export const AllowCrossTenant = () => SetMetadata('allow-cross-tenant', true);

/**
 * Mark an endpoint as not requiring tenant context
 * Useful for public endpoints or system operations
 */
export const NoTenantRequired = () => SetMetadata('require-tenant', false);
