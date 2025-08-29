import { SetMetadata, applyDecorators, UseGuards } from '@nestjs/common';
import { TenantGuard } from '../guards/tenant.guard';

/**
 * Decorator to require tenant access for specific resources
 * @param resource - The resource type being accessed
 * @param action - The action being performed (read, write, delete, etc.)
 */
export const RequireTenantAccess = (
  resource: string,
  action: string = 'read',
) => {
  return applyDecorators(
    UseGuards(TenantGuard),
    SetMetadata('tenant-resource', resource),
    SetMetadata('tenant-action', action),
    SetMetadata('require-tenant', true),
  );
};

/**
 * Decorator to get tenant context as a parameter
 */
export { TenantContext } from '../../decorators/tenant-context.decorator';

/**
 * Mark a method to validate tenant ownership of an entity
 */
export const ValidateTenantOwnership = () =>
  SetMetadata('validate-tenant-ownership', true);
