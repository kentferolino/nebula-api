import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { UnauthorizedException } from '@nestjs/common';
import { TenantGuard } from './tenant.guard';
import { TenantContextService } from '../services/tenant-context.service';
import { TenantTestFactory } from '../../../../test/factories/tenant-test.factory';
import {
  createMockExecutionContext,
  createMockGqlExecutionContext,
} from '../../../../test/utils/tenant-test.utils';
import {
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../types/tenant-context.types';
import { UserRole } from '../../decorators/roles.decorator';
import { TenantContextMissingException } from '../types/tenant-errors.types';

describe('TenantGuard', () => {
  let guard: TenantGuard;
  let tenantContextService: jest.Mocked<TenantContextService>;
  let reflector: jest.Mocked<Reflector>;
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        TenantGuard,
        {
          provide: TenantContextService,
          useValue: {
            hasTenantContext: jest.fn(),
            getTenantContext: jest.fn(),
            hasSystemContext: jest.fn(),
            runWithTenantContext: jest.fn(),
            runWithSystemContext: jest.fn(),
            setTenantContext: jest.fn(),
            clearTenantContext: jest.fn(),
          },
        },
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<TenantGuard>(TenantGuard);
    tenantContextService = module.get(TenantContextService);
    reflector = module.get(Reflector);
    TenantTestFactory.resetIdCounter();
  });

  afterEach(async () => {
    await module.close();
    jest.clearAllMocks();
  });

  describe('HTTP Context', () => {
    it('should allow access for authenticated user with tenant context', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: toUserId(user.id),
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      tenantContextService.hasTenantContext.mockReturnValue(true);
      tenantContextService.getTenantContext.mockReturnValue(tenantContext);

      const result = guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should deny access for unauthenticated user', () => {
      const request = { user: null };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });

    it('should deny access when tenant context is missing', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };

      const request = { user };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      tenantContextService.hasTenantContext.mockReturnValue(false);

      expect(() => guard.canActivate(context)).toThrow(
        TenantContextMissingException,
      );
    });

    it('should allow access when tenant is not required', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const request = { user };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(false); // require-tenant

      const result = guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should validate organization access', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: toUserId(user.id),
        organizationId: toOrganizationId('org-2'), // Different org
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      tenantContextService.hasTenantContext.mockReturnValue(true);
      tenantContextService.getTenantContext.mockReturnValue(tenantContext);

      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });

    it('should validate company access', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: toUserId(user.id),
        organizationId: user.organizationId,
        companyId: toCompanyId('comp-2'), // Different company
        role: user.role,
      });

      const request = { user };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      tenantContextService.hasTenantContext.mockReturnValue(true);
      tenantContextService.getTenantContext.mockReturnValue(tenantContext);

      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });

    it('should allow super admin cross-tenant access', () => {
      const user = {
        id: 'super-admin',
        organizationId: toOrganizationId('org-admin'),
        companyId: toCompanyId('comp-admin'),
        role: UserRole.SUPER_ADMIN,
      };

      const request = { user };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(true) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      const result = guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should enforce tenant context for super admin without cross-tenant flag', () => {
      const user = {
        id: 'super-admin',
        organizationId: toOrganizationId('org-admin'),
        companyId: toCompanyId('comp-admin'),
        role: UserRole.SUPER_ADMIN,
      };

      const request = { user };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      tenantContextService.hasTenantContext.mockReturnValue(false);

      expect(() => guard.canActivate(context)).toThrow(
        TenantContextMissingException,
      );
    });
  });

  describe('GraphQL Context', () => {
    it('should handle GraphQL execution context', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: toUserId(user.id),
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const context = createMockGqlExecutionContext(user, tenantContext);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant
      jest.spyOn(context, 'getType').mockReturnValue('graphql');

      tenantContextService.hasTenantContext.mockReturnValue(true);
      tenantContextService.getTenantContext.mockReturnValue(tenantContext);

      const result = guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should deny access for GraphQL without authentication', () => {
      const context = createMockGqlExecutionContext(null, null);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant
      jest.spyOn(context, 'getType').mockReturnValue('graphql');

      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });

    it('should validate tenant context in GraphQL', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };

      const context = createMockGqlExecutionContext(user, null);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant
      jest.spyOn(context, 'getType').mockReturnValue('graphql');

      tenantContextService.hasTenantContext.mockReturnValue(false);

      expect(() => guard.canActivate(context)).toThrow(
        TenantContextMissingException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing reflector metadata gracefully', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: toUserId(user.id),
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user };
      const context = createMockExecutionContext(request);

      // No metadata set (returns undefined)
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      tenantContextService.hasTenantContext.mockReturnValue(true);
      tenantContextService.getTenantContext.mockReturnValue(tenantContext);

      const result = guard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should handle unknown execution context type', () => {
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

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      expect(() => guard.canActivate(context)).toThrow(Error);
    });

    it('should handle tenant context on request for compatibility', () => {
      const user = {
        id: 'user-1',
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      };
      const tenantContext = TenantTestFactory.createTenantContext({
        userId: toUserId(user.id),
        organizationId: user.organizationId,
        companyId: user.companyId,
        role: user.role,
      });

      const request = { user, tenantContext };
      const context = createMockExecutionContext(request);

      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValueOnce(false) // allow-cross-tenant
        .mockReturnValueOnce(true); // require-tenant

      tenantContextService.hasTenantContext.mockReturnValue(false);

      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });
  });
});
