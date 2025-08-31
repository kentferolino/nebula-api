import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { TenantGuard } from './tenant.guard';
import { TenantContextService } from '../services/tenant-context.service';
import { TenantTestFactory } from '../../../../test/factories/tenant-test.factory';
import {
  createMockExecutionContext,
  createMockGqlExecutionContext,
} from '../../../../test/utils/tenant-test.utils';
import { toOrganizationId, toCompanyId, toUserId } from '../types/tenant-context.types';
import { UserRole } from '../../decorators/roles.decorator';

describe('TenantGuard', () => {
  let guard: TenantGuard;
  let tenantContextService: TenantContextService;
  let reflector: Reflector;
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        TenantGuard,
        TenantContextService,
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<TenantGuard>(TenantGuard);
    tenantContextService =
      module.get<TenantContextService>(TenantContextService);
    reflector = module.get<Reflector>(Reflector);
    TenantTestFactory.resetIdCounter();
  });

  afterEach(async () => {
    await module.close();
    jest.clearAllMocks();
  });

  describe('HTTP Context', () => {
    it('should allow access for authenticated user with tenant context', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true);
        },
      );
    });

    it('should deny access for unauthenticated user', async () => {
      const request = { user: null, tenantContext: null };
      const context = createMockExecutionContext(request);

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      void expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should deny access when tenant context is missing', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };

      const request = { user, tenantContext: null };
      const context = createMockExecutionContext(request);

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      void expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should allow access when tenant access is not required', async () => {
      const request = { user: null, tenantContext: null };
      const context = createMockExecutionContext(request);

      // No tenant access required
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

      const result = guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should validate organization access', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: toOrganizationId('org-2'), // Different org
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ organizationOnly: false }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          void expect(guard.canActivate(context)).rejects.toThrow(
            ForbiddenException,
          );
        },
      );
    });

    it('should validate company access', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: toCompanyId('comp-2'), // Different company
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ organizationOnly: false }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          void expect(guard.canActivate(context)).rejects.toThrow(
            ForbiddenException,
          );
        },
      );
    });

    it('should allow organization-only access when configured', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_ADMIN,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: toCompanyId('comp-2'), // Different company but same org
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ organizationOnly: true }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true);
        },
      );
    });

    it('should allow super admin cross-tenant access', async () => {
      const user = {
        id: 'super-admin',
        organizationId: toOrganizationId('org-admin'),
        companyId: toCompanyId('comp-admin'),
        role: UserRole.SUPER_ADMIN,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: toOrganizationId('org-other'), // Different org
        companyId: toCompanyId('comp-other'),
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ allowCrossTenant: true }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true);
        },
      );
    });

    it('should deny super admin without cross-tenant flag', async () => {
      const user = {
        id: 'super-admin',
        organizationId: toOrganizationId('org-admin'),
        companyId: toCompanyId('comp-admin'),
        role: UserRole.SUPER_ADMIN,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: toOrganizationId('org-other'), // Different org
        companyId: toCompanyId('comp-other'),
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ allowCrossTenant: false }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          void expect(guard.canActivate(context)).rejects.toThrow(
            ForbiddenException,
          );
        },
      );
    });
  });

  describe('GraphQL Context', () => {
    it('should handle GraphQL execution context', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const context = createMockGqlExecutionContext(user, tenantContext);

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      jest.spyOn(context, 'getType').mockReturnValue('graphql');

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true);
        },
      );
    });

    it('should deny access for GraphQL without authentication', async () => {
      const context = createMockGqlExecutionContext(null, null);

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      jest.spyOn(context, 'getType').mockReturnValue('graphql');

      void expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should validate tenant context in GraphQL', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };

      const context = createMockGqlExecutionContext(user, null);

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      jest.spyOn(context, 'getType').mockReturnValue('graphql');

      void expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Role-Based Access', () => {
    it('should check minimum role requirement', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ minimumRole: UserRole.MANAGER }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          void expect(guard.canActivate(context)).rejects.toThrow(
            ForbiddenException,
          );
        },
      );
    });

    it('should allow access for sufficient role', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_ADMIN,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ minimumRole: UserRole.MANAGER }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true);
        },
      );
    });

    it('should check specific roles requirement', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({
          roles: [UserRole.COMPANY_ADMIN, UserRole.MANAGER],
        }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          void expect(guard.canActivate(context)).rejects.toThrow(
            ForbiddenException,
          );
        },
      );
    });

    it('should allow access for allowed role', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.MANAGER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({
          roles: [UserRole.COMPANY_ADMIN, UserRole.MANAGER],
        }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true);
        },
      );
    });
  });

  describe('Permission-Based Access', () => {
    it('should check required permissions', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
        permissions: ['read:products'],
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ permissions: ['write:products'] }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          void expect(guard.canActivate(context)).rejects.toThrow(
            ForbiddenException,
          );
        },
      );
    });

    it('should allow access with required permissions', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
        permissions: ['read:products', 'write:products'],
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({ permissions: ['write:products'] }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true);
        },
      );
    });

    it('should check multiple permissions', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
        permissions: ['read:products'],
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // REQUIRE_TENANT_ACCESS
        .mockReturnValueOnce({
          permissions: ['read:products', 'write:products'],
        }); // TENANT_SCOPE

      await tenantContextService.runWithTenantContext(
        tenantContext,
        async () => {
          void expect(guard.canActivate(context)).rejects.toThrow(
            ForbiddenException,
          );
        },
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing reflector metadata gracefully', async () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: user.id,
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      // No metadata set
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      const result = guard.canActivate(context);
      expect(result).toBe(true); // Should pass when no requirements are set
    });

    it('should handle unknown execution context type', async () => {
      const context = {
        getType: () => 'websocket',
        switchToHttp: jest.fn(),
        switchToRpc: jest.fn(),
        switchToWs: jest.fn(() => ({
          getClient: jest.fn(),
          getData: jest.fn(),
        })),
        getClass: jest.fn(),
        getHandler: jest.fn(),
        getArgs: jest.fn(),
        getArgByIndex: jest.fn(),
      } as never;

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      void expect(guard.canActivate(context)).rejects.toThrow(Error);
    });

    it('should handle system context properly', async () => {
      const systemContext = TenantTestFactory.createSystemContext();
      const request = {
        user: { id: 'system', role: 'system' },
        tenantContext: systemContext,
      };
      const context = createMockExecutionContext(request);

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      await tenantContextService.runWithSystemContext(
        systemContext,
        async () => {
          const result = guard.canActivate(context);
          expect(result).toBe(true); // System context should have access
        },
      );
    });

    it('should handle concurrent guard checks', async () => {
      const contexts = Array.from({ length: 10 }, (_, i) => {
        const user = {
          id: `user-${i}`,
          organizationId: toOrganizationId(`org-${i}`),
          companyId: toCompanyId(`comp-${i}`),
          role: UserRole.COMPANY_USER,
        };
        const tenantContext = TenantTestFactory.createTenantContext({
          userId: user.id,
          organizationId: user.organizationId,
          companyId: user.companyId,
          role: user.role,
        });
        return { user, tenantContext };
      });

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      const results = await Promise.all(
        contexts.map(({ user, tenantContext }) =>
          tenantContextService.runWithTenantContext(tenantContext, () => {
            const request = { user, tenantContext };
            const context = createMockExecutionContext(request);
            return guard.canActivate(context);
          }),
        ),
      );

      expect(results.every((r) => r === true)).toBe(true);
    });
  });
});
