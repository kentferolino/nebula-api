import { SetMetadata } from '@nestjs/common';

export enum Role {
  SUPER_ADMIN = 'super_admin',
  ORGANIZATION_ADMIN = 'organization_admin',
  COMPANY_ADMIN = 'company_admin',
  COMPANY_USER = 'company_user',
  CUSTOMER = 'customer',
  // Legacy roles for backward compatibility
  OWNER = 'owner',
  ADMIN = 'admin',
  MANAGER = 'manager',
  STAFF = 'staff',
}

// Export alias for backward compatibility
export { Role as UserRole };

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
