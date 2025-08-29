import { Test, TestingModule } from '@nestjs/testing';
import { Request, Response } from 'express';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TenantContextMiddleware } from './tenant-context.middleware';
import { TenantContextService } from '../services/tenant-context.service';
import { Company } from '../../../modules/tenant/entities/company.entity';
import { Organization } from '../../../modules/tenant/entities/organization.entity';
import { TenantTestFactory } from '../../../../test/factories/tenant-test.factory';
import { createMockRepository } from '../../../../test/utils/tenant-test.utils';
import { toOrganizationId, toCompanyId } from '../types/tenant-context.types';
import { UserRole } from '../../decorators/roles.decorator';

describe('TenantContextMiddleware', () => {
  let middleware: TenantContextMiddleware;
  let tenantContextService: TenantContextService;
  let jwtService: JwtService;
  let module: TestingModule;
  let mockCompanyRepo: ReturnType<typeof createMockRepository>;
  let mockOrgRepo: ReturnType<typeof createMockRepository>;

  beforeEach(async () => {
    mockCompanyRepo = createMockRepository();
    mockOrgRepo = createMockRepository();

    module = await Test.createTestingModule({
      providers: [
        TenantContextMiddleware,
        TenantContextService,
        {
          provide: JwtService,
          useValue: {
            verify: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Company),
          useValue: mockCompanyRepo,
        },
        {
          provide: getRepositoryToken(Organization),
          useValue: mockOrgRepo,
        },
      ],
    }).compile();

    middleware = module.get<TenantContextMiddleware>(TenantContextMiddleware);
    tenantContextService = module.get<TenantContextService>(
      TenantContextService,
    );
    jwtService = module.get<JwtService>(JwtService);
    TenantTestFactory.resetIdCounter();
  });

  afterEach(async () => {
    await module.close();
    jest.clearAllMocks();
  });

  describe('use', () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let mockNext: jest.Mock;

    beforeEach(() => {
      mockReq = {
        headers: {},
        url: '/api/test',
        user: null,
      };
      mockRes = {};
      mockNext = jest.fn();
    });

    it('should extract JWT from Authorization header and set tenant context', async () => {
      const payload = {
        sub: 'user-1',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);

      const organization = TenantTestFactory.createOrganization({
        id: toOrganizationId('org-1'),
        name: 'Test Org',
      });
      const company = TenantTestFactory.createCompany(organization.id, {
        id: toCompanyId('comp-1'),
        name: 'Test Company',
      });

      mockOrgRepo.findOne.mockResolvedValue(organization);
      mockCompanyRepo.findOne.mockResolvedValue(company);

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(jwtService.verify).toHaveBeenCalledWith('valid-token');
      expect(mockOrgRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'org-1' },
      });
      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'comp-1', organizationId: 'org-1' },
      });
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeDefined();
      expect((mockReq as any).tenantContext.organizationId).toBe('org-1');
      expect((mockReq as any).tenantContext.companyId).toBe('comp-1');
    });

    it('should handle missing Authorization header', async () => {
      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(jwtService.verify).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should handle invalid JWT token', async () => {
      mockReq.headers = {
        authorization: 'Bearer invalid-token',
      };

      jest.spyOn(jwtService, 'verify').mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(jwtService.verify).toHaveBeenCalledWith('invalid-token');
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should handle JWT without tenant information', async () => {
      const payload = {
        sub: 'user-1',
        role: UserRole.CUSTOMER,
        // No organizationId or companyId
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(jwtService.verify).toHaveBeenCalledWith('valid-token');
      expect(mockOrgRepo.findOne).not.toHaveBeenCalled();
      expect(mockCompanyRepo.findOne).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should handle organization not found', async () => {
      const payload = {
        sub: 'user-1',
        organizationId: 'org-999',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);
      mockOrgRepo.findOne.mockResolvedValue(null);

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(mockOrgRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'org-999' },
      });
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should handle company not found', async () => {
      const payload = {
        sub: 'user-1',
        organizationId: 'org-1',
        companyId: 'comp-999',
        role: UserRole.COMPANY_USER,
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);

      const organization = TenantTestFactory.createOrganization({
        id: toOrganizationId('org-1'),
      });
      mockOrgRepo.findOne.mockResolvedValue(organization);
      mockCompanyRepo.findOne.mockResolvedValue(null);

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(mockCompanyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'comp-999', organizationId: 'org-1' },
      });
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should handle super admin with system context', async () => {
      const payload = {
        sub: 'super-admin',
        role: UserRole.SUPER_ADMIN,
        isSuperAdmin: true,
      };

      mockReq.headers = {
        authorization: 'Bearer admin-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(jwtService.verify).toHaveBeenCalledWith('admin-token');
      expect(mockOrgRepo.findOne).not.toHaveBeenCalled();
      expect(mockCompanyRepo.findOne).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
      
      const context = (mockReq as any).tenantContext;
      expect(context).toBeDefined();
      expect(context.type).toBe('system');
    });

    it('should set user on request when JWT is valid', async () => {
      const payload = {
        sub: 'user-1',
        email: 'user@test.com',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);

      const organization = TenantTestFactory.createOrganization({
        id: toOrganizationId('org-1'),
      });
      const company = TenantTestFactory.createCompany(organization.id, {
        id: toCompanyId('comp-1'),
      });

      mockOrgRepo.findOne.mockResolvedValue(organization);
      mockCompanyRepo.findOne.mockResolvedValue(company);

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect((mockReq as any).user).toBeDefined();
      expect((mockReq as any).user.id).toBe('user-1');
      expect((mockReq as any).user.email).toBe('user@test.com');
      expect((mockReq as any).user.role).toBe(UserRole.COMPANY_USER);
    });

    it('should use tenant context service to run with context', async () => {
      const payload = {
        sub: 'user-1',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);

      const organization = TenantTestFactory.createOrganization({
        id: toOrganizationId('org-1'),
      });
      const company = TenantTestFactory.createCompany(organization.id, {
        id: toCompanyId('comp-1'),
      });

      mockOrgRepo.findOne.mockResolvedValue(organization);
      mockCompanyRepo.findOne.mockResolvedValue(company);

      const runWithSpy = jest.spyOn(
        tenantContextService,
        'runWithTenantContext',
      );

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(runWithSpy).toHaveBeenCalled();
      const [context, callback] = runWithSpy.mock.calls[0];
      expect(context.organizationId).toBe(toOrganizationId('org-1'));
      expect(context.companyId).toBe(toCompanyId('comp-1'));
      expect(typeof callback).toBe('function');
    });

    it('should handle database errors gracefully', async () => {
      const payload = {
        sub: 'user-1',
        organizationId: 'org-1',
        companyId: 'comp-1',
        role: UserRole.COMPANY_USER,
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);
      mockOrgRepo.findOne.mockRejectedValue(new Error('Database error'));

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should skip middleware for public endpoints', async () => {
      mockReq.url = '/health';

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(jwtService.verify).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle malformed authorization header', async () => {
      mockReq.headers = {
        authorization: 'InvalidFormat',
      };

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(jwtService.verify).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should validate company belongs to organization', async () => {
      const payload = {
        sub: 'user-1',
        organizationId: 'org-1',
        companyId: 'comp-2',
        role: UserRole.COMPANY_USER,
      };

      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue(payload);

      const organization = TenantTestFactory.createOrganization({
        id: toOrganizationId('org-1'),
      });
      const company = TenantTestFactory.createCompany(
        toOrganizationId('org-2'), // Different org
        {
          id: toCompanyId('comp-2'),
        },
      );

      mockOrgRepo.findOne.mockResolvedValue(organization);
      mockCompanyRepo.findOne.mockResolvedValue(company);

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      // Should not set context if company doesn't belong to org
      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });
  });

  describe('Edge Cases', () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let mockNext: jest.Mock;

    beforeEach(() => {
      mockReq = {
        headers: {},
        url: '/api/test',
      };
      mockRes = {};
      mockNext = jest.fn();
    });

    it('should handle concurrent requests with different contexts', async () => {
      const payloads = [
        {
          sub: 'user-1',
          organizationId: 'org-1',
          companyId: 'comp-1',
          role: UserRole.COMPANY_USER,
        },
        {
          sub: 'user-2',
          organizationId: 'org-2',
          companyId: 'comp-2',
          role: UserRole.COMPANY_ADMIN,
        },
      ];

      const requests = payloads.map((payload, index) => {
        const req = {
          headers: { authorization: `Bearer token-${index}` },
          url: '/api/test',
        };

        jest
          .spyOn(jwtService, 'verify')
          .mockImplementationOnce(() => payload);

        const org = TenantTestFactory.createOrganization({
          id: toOrganizationId(payload.organizationId),
        });
        const company = TenantTestFactory.createCompany(org.id, {
          id: toCompanyId(payload.companyId),
        });

        mockOrgRepo.findOne.mockResolvedValueOnce(org);
        mockCompanyRepo.findOne.mockResolvedValueOnce(company);

        return middleware.use(req as Request, mockRes as Response, mockNext);
      });

      await Promise.all(requests);

      expect(mockNext).toHaveBeenCalledTimes(2);
    });

    it('should handle empty JWT payload', async () => {
      mockReq.headers = {
        authorization: 'Bearer valid-token',
      };

      jest.spyOn(jwtService, 'verify').mockReturnValue({});

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });

    it('should handle JWT with expired token', async () => {
      mockReq.headers = {
        authorization: 'Bearer expired-token',
      };

      jest.spyOn(jwtService, 'verify').mockImplementation(() => {
        const error = new Error('Token expired') as any;
        error.name = 'TokenExpiredError';
        throw error;
      });

      await middleware.use(
        mockReq as Request,
        mockRes as Response,
        mockNext,
      );

      expect(mockNext).toHaveBeenCalled();
      expect((mockReq as any).tenantContext).toBeUndefined();
    });
  });
});