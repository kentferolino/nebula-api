import { Test, TestingModule } from '@nestjs/testing';
import { Request, Response } from 'express';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TenantContextMiddleware } from './tenant-context.middleware';
import { TenantContextService } from '../services/tenant-context.service';
import { Company } from '../../../modules/tenant/entities/company.entity';
import { TenantTestFactory } from '../../../../test/factories/tenant-test.factory';
import { createMockRepository } from '../../../../test/utils/tenant-test.utils';
import {
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../types/tenant-context.types';
import { UserRole } from '../../decorators/roles.decorator';

interface RequestWithUser extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    organizationId?: string;
    companyId?: string;
  };
  tenantContext?: any;
}

describe('TenantContextMiddleware', () => {
  let middleware: TenantContextMiddleware;
  let tenantContextService: TenantContextService;
  let module: TestingModule;
  let mockCompanyRepo: ReturnType<typeof createMockRepository>;

  beforeEach(async () => {
    mockCompanyRepo = createMockRepository();

    module = await Test.createTestingModule({
      providers: [
        TenantContextMiddleware,
        TenantContextService,
        {
          provide: getRepositoryToken(Company),
          useValue: mockCompanyRepo,
        },
      ],
    }).compile();

    middleware = module.get<TenantContextMiddleware>(TenantContextMiddleware);
    tenantContextService =
      module.get<TenantContextService>(TenantContextService);
    TenantTestFactory.resetIdCounter();
  });

  afterEach(async () => {
    await module.close();
    jest.clearAllMocks();
  });

  describe('use', () => {
    let mockReq: RequestWithUser;
    let mockRes: Partial<Response>;
    let mockNext: jest.Mock;

    beforeEach(() => {
      mockReq = {
        headers: {},
        url: '/api/test',
        user: undefined,
      } as RequestWithUser;
      mockRes = {};
      mockNext = jest.fn();
    });

    it('should skip for unauthenticated requests', async () => {
      await middleware.use(mockReq, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.tenantContext).toBeUndefined();
    });

    it('should set tenant context for authenticated user', async () => {
      mockReq.user = {
        id: 'user-1',
        email: 'user@test.com',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      const company = TenantTestFactory.createCompany(
        toOrganizationId('org-1'),
        {
          id: toCompanyId('comp-1'),
          name: 'Test Company',
        },
      );

      mockCompanyRepo.findOne.mockResolvedValue(company);

      const runWithSpy = jest.spyOn(
        tenantContextService,
        'runWithTenantContext',
      );

      await middleware.use(mockReq, mockRes as Response, mockNext);

      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'comp-1', organizationId: 'org-1' },
      });
      expect(runWithSpy).toHaveBeenCalled();
      const [context, callback] = runWithSpy.mock.calls[0];
      expect(context.organizationId).toBe(toOrganizationId('org-1'));
      expect(context.companyId).toBe(toCompanyId('comp-1'));
      expect(context.userId).toBe(toUserId('user-1'));
      expect(context.role).toBe(UserRole.COMPANY_USER);

      // Execute the callback to ensure next is called
      await callback();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle super admin without tenant context', async () => {
      mockReq.user = {
        id: 'super-admin',
        email: 'admin@test.com',
        role: UserRole.SUPER_ADMIN,
      };

      await middleware.use(mockReq, mockRes as Response, mockNext);

      expect(mockCompanyRepo.findOne).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle super admin with tenant context', async () => {
      mockReq.user = {
        id: 'super-admin',
        email: 'admin@test.com',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.SUPER_ADMIN,
      };

      const company = TenantTestFactory.createCompany(
        toOrganizationId('org-1'),
        {
          id: toCompanyId('comp-1'),
        },
      );

      mockCompanyRepo.findOne.mockResolvedValue(company);

      await middleware.use(mockReq, mockRes as Response, mockNext);

      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'comp-1', organizationId: 'org-1' },
      });
      expect(mockNext).toHaveBeenCalled();
    });

    it('should throw error for missing organizationId', async () => {
      mockReq.user = {
        id: 'user-1',
        email: 'user@test.com',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      const nextSpy = jest.fn();
      await middleware.use(mockReq, mockRes as Response, nextSpy);

      expect(nextSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Missing required tenant context'),
        }),
      );
    });

    it('should throw error for missing companyId', async () => {
      mockReq.user = {
        id: 'user-1',
        email: 'user@test.com',
        organizationId: 'org-1',
        role: UserRole.COMPANY_USER,
      };

      const nextSpy = jest.fn();
      await middleware.use(mockReq, mockRes as Response, nextSpy);

      expect(nextSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Missing required tenant context'),
        }),
      );
    });

    it('should validate company belongs to organization', async () => {
      mockReq.user = {
        id: 'user-1',
        email: 'user@test.com',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      // Company not found - invalid access
      mockCompanyRepo.findOne.mockResolvedValue(null);

      const nextSpy = jest.fn();
      await middleware.use(mockReq, mockRes as Response, nextSpy);

      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'comp-1', organizationId: 'org-1' },
      });
      expect(nextSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Invalid tenant access'),
        }),
      );
    });

    it('should handle database errors gracefully', async () => {
      mockReq.user = {
        id: 'user-1',
        email: 'user@test.com',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      mockCompanyRepo.findOne.mockRejectedValue(new Error('Database error'));

      const nextSpy = jest.fn();
      await middleware.use(mockReq, mockRes as Response, nextSpy);

      expect(nextSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Invalid tenant access'),
        }),
      );
    });

    it('should attach tenant context to request', async () => {
      mockReq.user = {
        id: 'user-1',
        email: 'user@test.com',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      const company = TenantTestFactory.createCompany(
        toOrganizationId('org-1'),
        {
          id: toCompanyId('comp-1'),
        },
      );

      mockCompanyRepo.findOne.mockResolvedValue(company);

      const runWithSpy = jest
        .spyOn(tenantContextService, 'runWithTenantContext')
        .mockImplementation(async (_context, callback) => {
          await callback();
        });

      await middleware.use(mockReq, mockRes as Response, mockNext);

      expect(runWithSpy).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle concurrent requests with different contexts', async () => {
      const users = [
        {
          id: 'user-1',
          email: 'user1@test.com',
          organizationId: 'org-1',
          companyId: 'comp-1',
          role: UserRole.COMPANY_USER,
        },
        {
          id: 'user-2',
          email: 'user2@test.com',
          organizationId: 'org-2',
          companyId: 'comp-2',
          role: UserRole.COMPANY_ADMIN,
        },
      ];

      const requests = users.map((user) => {
        const req = {
          headers: {},
          url: '/api/test',
          user,
        } as RequestWithUser;

        const company = TenantTestFactory.createCompany(
          toOrganizationId(user.organizationId),
          {
            id: toCompanyId(user.companyId),
          },
        );

        mockCompanyRepo.findOne.mockResolvedValueOnce(company);

        return middleware.use(req, mockRes as Response, mockNext);
      });

      await Promise.all(requests);

      expect(mockNext).toHaveBeenCalledTimes(2);
      expect(mockCompanyRepo.findOne).toHaveBeenCalledTimes(2);
    });
  });
});
