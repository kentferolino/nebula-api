import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { TenantQueryBuilderService } from './tenant-query-builder.service';
import { TenantContextService } from './tenant-context.service';
import {
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../types/tenant-context.types';
import { UserRole } from '../../decorators/roles.decorator';

describe('TenantQueryBuilderService', () => {
  let service: TenantQueryBuilderService;
  let tenantContextService: jest.Mocked<TenantContextService>;
  let cacheManager: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantQueryBuilderService,
        {
          provide: TenantContextService,
          useValue: {
            getTenantContext: jest.fn(),
            getOrganizationId: jest.fn(),
            getCompanyId: jest.fn(),
            getUserId: jest.fn(),
            getRole: jest.fn(),
            setTenantContext: jest.fn(),
            clearTenantContext: jest.fn(),
            hasTenantContext: jest.fn(),
            hasSystemContext: jest.fn(),
            runWithTenantContext: jest.fn(),
            runWithSystemContext: jest.fn(),
          },
        },
        {
          provide: CACHE_MANAGER,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
            reset: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<TenantQueryBuilderService>(TenantQueryBuilderService);
    tenantContextService = module.get(TenantContextService);
    cacheManager = module.get(CACHE_MANAGER);
  });

  describe('applyTenantFilter', () => {
    it('should apply organization and company filters', () => {
      const orgId = toOrganizationId('org-1');
      const compId = toCompanyId('comp-1');

      tenantContextService.getTenantContext.mockReturnValue({
        organizationId: orgId,
        companyId: compId,
        userId: toUserId('user-1'),
        role: UserRole.COMPANY_USER,
      });

      const mockQueryBuilder: any = {
        alias: 'entity',
        andWhere: jest.fn().mockReturnThis(),
      };

      const result = service.applyTenantFilter(mockQueryBuilder);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'entity.organizationId = :organizationId',
        { organizationId: orgId },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'entity.companyId = :companyId',
        { companyId: compId },
      );
      expect(result).toBe(mockQueryBuilder);
    });

    it('should only apply organization filter when requireCompany is false', () => {
      const orgId = toOrganizationId('org-1');

      tenantContextService.getTenantContext.mockReturnValue({
        organizationId: orgId,
        companyId: toCompanyId('comp-1'),
        userId: toUserId('user-1'),
        role: UserRole.ORGANIZATION_ADMIN,
      });

      const mockQueryBuilder: any = {
        alias: 'entity',
        andWhere: jest.fn().mockReturnThis(),
      };

      const result = service.applyTenantFilter(mockQueryBuilder, {
        requireCompany: false,
      });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'entity.organizationId = :organizationId',
        { organizationId: orgId },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledTimes(1);
      expect(result).toBe(mockQueryBuilder);
    });
  });

  describe('createTenantRepository', () => {
    it('should create a repository with tenant filters', () => {
      const orgId = toOrganizationId('org-1');
      const compId = toCompanyId('comp-1');

      tenantContextService.getTenantContext.mockReturnValue({
        organizationId: orgId,
        companyId: compId,
        userId: toUserId('user-1'),
        role: UserRole.COMPANY_USER,
      });

      const mockRepository: any = {
        find: jest.fn().mockResolvedValue([]),
        findOne: jest.fn().mockResolvedValue(null),
        save: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockReturnValue({}),
        delete: jest.fn().mockResolvedValue({}),
        count: jest.fn().mockResolvedValue(0),
        createQueryBuilder: jest.fn().mockReturnValue({
          alias: 'entity',
          andWhere: jest.fn().mockReturnThis(),
        }),
        metadata: { name: 'TestEntity' },
      };

      const tenantRepo = service.createTenantRepository(mockRepository);

      expect(tenantRepo).toBeDefined();
      expect(tenantRepo.find).toBeDefined();
      expect(tenantRepo.findOne).toBeDefined();
      expect(tenantRepo.save).toBeDefined();
    });
  });

  describe('findWithCache', () => {
    it('should apply tenant filters and use cache', async () => {
      const orgId = toOrganizationId('org-1');
      const compId = toCompanyId('comp-1');

      tenantContextService.getTenantContext.mockReturnValue({
        organizationId: orgId,
        companyId: compId,
        userId: toUserId('user-1'),
        role: UserRole.COMPANY_USER,
      });

      const mockRepository: any = {
        find: jest.fn().mockResolvedValue([]),
        metadata: { name: 'TestEntity' },
      };

      cacheManager.get.mockResolvedValue(null);
      cacheManager.set.mockResolvedValue(undefined);

      const options = { where: { isActive: true } as any };
      await service.findWithCache(mockRepository, options);

      expect(cacheManager.get).toHaveBeenCalled();
    });
  });

  describe('tenant repository operations', () => {
    it('should perform findOne with tenant filters', async () => {
      const orgId = toOrganizationId('org-1');
      const compId = toCompanyId('comp-1');

      tenantContextService.getTenantContext.mockReturnValue({
        organizationId: orgId,
        companyId: compId,
        userId: toUserId('user-1'),
        role: UserRole.COMPANY_USER,
      });

      const mockRepository: any = {
        find: jest.fn().mockResolvedValue([]),
        findOne: jest.fn().mockResolvedValue(null),
        save: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockReturnValue({}),
        delete: jest.fn().mockResolvedValue({}),
        count: jest.fn().mockResolvedValue(0),
        createQueryBuilder: jest.fn().mockReturnValue({
          alias: 'entity',
          andWhere: jest.fn().mockReturnThis(),
        }),
        metadata: { name: 'TestEntity' },
      };

      const tenantRepo = service.createTenantRepository(mockRepository);
      await tenantRepo.findOne({ where: { id: '123' } });

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: '123',
          organizationId: orgId,
          companyId: compId,
        },
      });
    });
  });

  describe('cache management', () => {
    it('should use cache when enabled', async () => {
      const orgId = toOrganizationId('org-1');
      const compId = toCompanyId('comp-1');

      tenantContextService.getTenantContext.mockReturnValue({
        organizationId: orgId,
        companyId: compId,
        userId: toUserId('user-1'),
        role: UserRole.COMPANY_USER,
      });

      cacheManager.get.mockResolvedValue(null);
      cacheManager.set.mockResolvedValue(undefined);

      const mockRepository: any = {
        find: jest.fn().mockResolvedValue([{ id: '123' }]),
        metadata: { name: 'TestEntity' },
      };

      await service.findWithCache(mockRepository, {
        where: { id: '123' },
        cache: true,
      });

      expect(cacheManager.get).toHaveBeenCalled();
      expect(cacheManager.set).toHaveBeenCalled();
    });
  });
});
