import { SetMetadata } from '@nestjs/common';
import {
  TenantScope,
  TENANT_SCOPE_KEY,
  TenantScopeOptions,
} from './tenant-scope.decorator';
import { UserRole } from '../../decorators/roles.decorator';

// Mock SetMetadata
jest.mock('@nestjs/common', () => ({
  ...jest.requireActual('@nestjs/common'),
  SetMetadata: jest.fn(),
}));

describe('TenantScope Decorator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Functionality', () => {
    it('should call SetMetadata with correct key and default options', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const result = TenantScope();

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {});
      expect(result).toBe(mockSetMetadataReturn);
    });

    it('should export the correct metadata key', () => {
      expect(TENANT_SCOPE_KEY).toBe('tenant-scope');
    });

    it('should pass through provided options', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const options: TenantScopeOptions = {
        organizationOnly: true,
        allowCrossTenant: false,
        skipCompanyFilter: true,
      };

      const result = TenantScope(options);

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, options);
      expect(result).toBe(mockSetMetadataReturn);
    });
  });

  describe('Option Combinations', () => {
    it('should handle organizationOnly option', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      TenantScope({ organizationOnly: true });

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        organizationOnly: true,
      });
    });

    it('should handle allowCrossTenant option', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      TenantScope({ allowCrossTenant: true });

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        allowCrossTenant: true,
      });
    });

    it('should handle skipCompanyFilter option', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      TenantScope({ skipCompanyFilter: true });

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        skipCompanyFilter: true,
      });
    });

    it('should handle minimumRole option', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      TenantScope({ minimumRole: UserRole.MANAGER });

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        minimumRole: UserRole.MANAGER,
      });
    });

    it('should handle roles array option', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const roles = [UserRole.COMPANY_ADMIN, UserRole.MANAGER];
      TenantScope({ roles });

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        roles,
      });
    });

    it('should handle permissions array option', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const permissions = ['read:products', 'write:products'];
      TenantScope({ permissions });

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        permissions,
      });
    });

    it('should handle multiple options combined', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const options: TenantScopeOptions = {
        organizationOnly: true,
        allowCrossTenant: false,
        minimumRole: UserRole.MANAGER,
        permissions: ['manage:company'],
      };

      TenantScope(options);

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, options);
    });
  });

  describe('Usage as Decorator', () => {
    it('should be usable as a method decorator', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      class TestController {
        @TenantScope({ organizationOnly: true })
        getOrganizationData() {
          return 'org-data';
        }
      }

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        organizationOnly: true,
      });
    });

    it('should be usable as a class decorator', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      @TenantScope({ allowCrossTenant: true })
      class TestController {
        getData() {
          return 'data';
        }
      }

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        allowCrossTenant: true,
      });
    });

    it('should work with multiple decorated methods', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      class TestController {
        @TenantScope({ organizationOnly: true })
        method1() {
          return 'method1';
        }

        @TenantScope({ skipCompanyFilter: true })
        method2() {
          return 'method2';
        }

        @TenantScope()
        method3() {
          return 'method3';
        }
      }

      expect(SetMetadata).toHaveBeenCalledTimes(3);
      expect(SetMetadata).toHaveBeenNthCalledWith(1, TENANT_SCOPE_KEY, {
        organizationOnly: true,
      });
      expect(SetMetadata).toHaveBeenNthCalledWith(2, TENANT_SCOPE_KEY, {
        skipCompanyFilter: true,
      });
      expect(SetMetadata).toHaveBeenNthCalledWith(3, TENANT_SCOPE_KEY, {});
    });

    it('should be composable with other decorators', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const RequireAuth = () => SetMetadata('require-auth', true);
      const RequireRole = (role: UserRole) => SetMetadata('require-role', role);

      class TestController {
        @RequireAuth()
        @RequireRole(UserRole.COMPANY_ADMIN)
        @TenantScope({ organizationOnly: true })
        adminMethod() {
          return 'admin';
        }
      }

      expect(SetMetadata).toHaveBeenCalledWith('require-auth', true);
      expect(SetMetadata).toHaveBeenCalledWith('require-role', UserRole.COMPANY_ADMIN);
      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {
        organizationOnly: true,
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle undefined options', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      TenantScope(undefined);

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {});
    });

    it('should handle empty options object', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      TenantScope({});

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, {});
    });

    it('should handle all boolean options as false', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const options: TenantScopeOptions = {
        organizationOnly: false,
        allowCrossTenant: false,
        skipCompanyFilter: false,
      };

      TenantScope(options);

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, options);
    });

    it('should handle empty arrays for roles and permissions', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const options: TenantScopeOptions = {
        roles: [],
        permissions: [],
      };

      TenantScope(options);

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, options);
    });
  });

  describe('Type Safety', () => {
    it('should accept valid UserRole values', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const validRoles = [
        UserRole.SUPER_ADMIN,
        UserRole.ORGANIZATION_ADMIN,
        UserRole.COMPANY_ADMIN,
        UserRole.COMPANY_USER,
        UserRole.CUSTOMER,
      ];

      validRoles.forEach((role) => {
        TenantScope({ minimumRole: role });
      });

      expect(SetMetadata).toHaveBeenCalledTimes(validRoles.length);
    });

    it('should handle mixed role configurations', () => {
      const mockSetMetadataReturn = jest.fn();
      (SetMetadata as jest.Mock).mockReturnValue(mockSetMetadataReturn);

      const options: TenantScopeOptions = {
        minimumRole: UserRole.MANAGER,
        roles: [UserRole.COMPANY_ADMIN, UserRole.SUPER_ADMIN],
      };

      TenantScope(options);

      expect(SetMetadata).toHaveBeenCalledWith(TENANT_SCOPE_KEY, options);
    });
  });
});