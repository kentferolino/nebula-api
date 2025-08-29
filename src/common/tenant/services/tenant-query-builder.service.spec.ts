import { Test, TestingModule } from '@nestjs/testing';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { TenantQueryBuilderService } from './tenant-query-builder.service';
import { TenantContextService } from './tenant-context.service';
import { TenantTestFactory } from '../../../../test/factories/tenant-test.factory';
import {
  createMockRepository,
  createMockCacheManager,
} from '../../../../test/utils/tenant-test.utils';
import {
  OrganizationId,
  CompanyId,
  toOrganizationId,
  toCompanyId,
} from '../types/tenant-context.types';
import { UserRole } from '../../decorators/roles.decorator';

// Mock entity for testing
class TestEntity {
  id: string;
  organizationId: OrganizationId;
  companyId: CompanyId;
  name: string;
  data: any;
}

describe('TenantQueryBuilderService', () => {
  let service: TenantQueryBuilderService;
  let tenantContextService: TenantContextService;
  let cacheManager: ReturnType<typeof createMockCacheManager>;
  let module: TestingModule;

  beforeEach(async () => {
    cacheManager = createMockCacheManager();

    module = await Test.createTestingModule({
      providers: [
        TenantQueryBuilderService,
        TenantContextService,
        {
          provide: CACHE_MANAGER,
          useValue: cacheManager,
        },
      ],
    }).compile();

    service = module.get<TenantQueryBuilderService>(TenantQueryBuilderService);
    tenantContextService =
      module.get<TenantContextService>(TenantContextService);
    TenantTestFactory.resetIdCounter();
  });

  afterEach(async () => {
    await module.close();
    jest.clearAllMocks();
  });

  describe('applyTenantFilter', () => {
    let queryBuilder: jest.Mocked<SelectQueryBuilder<TestEntity>>;
    let repository: jest.Mocked<Repository<TestEntity>>;

    beforeEach(() => {
      repository = createMockRepository<TestEntity>();
      queryBuilder = repository.createQueryBuilder() as jest.Mocked<
        SelectQueryBuilder<TestEntity>
      >;
    });

    it('should apply organization and company filters for regular users', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
        role: UserRole.COMPANY_USER,
      });

      await tenantContextService.runWithTenantContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity');

        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'entity.organizationId = :organizationId',
          { organizationId: toOrganizationId('org-1') },
        );
        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'entity.companyId = :companyId',
          { companyId: toCompanyId('comp-1') },
        );
      });
    });

    it('should apply only organization filter for organization-level queries', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity', {
          organizationOnly: true,
        });

        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'entity.organizationId = :organizationId',
          { organizationId: toOrganizationId('org-1') },
        );
        expect(queryBuilder.andWhere).not.toHaveBeenCalledWith(
          expect.stringContaining('companyId'),
          expect.any(Object),
        );
      });
    });

    it('should not apply filters for super admin with cross-tenant access', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-admin'),
        companyId: toCompanyId('comp-admin'),
        isSuperAdmin: true,
      });

      await tenantContextService.runWithTenantContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity', {
          allowCrossTenant: true,
        });

        expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      });
    });

    it('should apply filters for super admin without cross-tenant flag', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-admin'),
        companyId: toCompanyId('comp-admin'),
        isSuperAdmin: true,
      });

      await tenantContextService.runWithTenantContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity');

        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'entity.organizationId = :organizationId',
          { organizationId: toOrganizationId('org-admin') },
        );
      });
    });

    it('should handle custom field names', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity', {
          organizationField: 'orgId',
          companyField: 'compId',
        });

        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'entity.orgId = :organizationId',
          { organizationId: toOrganizationId('org-1') },
        );
        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'entity.compId = :companyId',
          { companyId: toCompanyId('comp-1') },
        );
      });
    });

    it('should skip company filter when skipCompanyFilter is true', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity', {
          skipCompanyFilter: true,
        });

        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'entity.organizationId = :organizationId',
          { organizationId: toOrganizationId('org-1') },
        );
        expect(queryBuilder.andWhere).not.toHaveBeenCalledWith(
          expect.stringContaining('companyId'),
          expect.any(Object),
        );
      });
    });

    it('should throw error when no tenant context exists', () => {
      expect(() => service.applyTenantFilter(queryBuilder, 'entity')).toThrow(
        'Tenant context is required for this operation',
      );
    });

    it('should work with system context', async () => {
      const context = TenantTestFactory.createSystemContext();

      await tenantContextService.runWithSystemContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity');

        // System context should not apply any filters
        expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      });
    });
  });

  describe('createTenantScopedRepository', () => {
    let repository: jest.Mocked<Repository<TestEntity>>;

    beforeEach(() => {
      repository = createMockRepository<TestEntity>();
    });

    it('should create a scoped repository with tenant filters', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, async () => {
        const scopedRepo = service.createTenantScopedRepository(repository);

        // Test find method
        await scopedRepo.find();
        expect(repository.find).toHaveBeenCalledWith({
          where: {
            organizationId: toOrganizationId('org-1'),
            companyId: toCompanyId('comp-1'),
          },
        });

        // Test findOne method
        await scopedRepo.findOne({ where: { id: 'test-id' } });
        expect(repository.findOne).toHaveBeenCalledWith({
          where: {
            id: 'test-id',
            organizationId: toOrganizationId('org-1'),
            companyId: toCompanyId('comp-1'),
          },
        });
      });
    });

    it('should apply filters to query builder', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      const queryBuilder = repository.createQueryBuilder() as jest.Mocked<
        SelectQueryBuilder<TestEntity>
      >;

      await tenantContextService.runWithTenantContext(context, () => {
        const scopedRepo = service.createTenantScopedRepository(repository);
        const result = scopedRepo.createQueryBuilder('alias');

        expect(repository.createQueryBuilder).toHaveBeenCalledWith('alias');
        expect(queryBuilder.andWhere).toHaveBeenCalledWith(
          'alias.organizationId = :organizationId',
          { organizationId: toOrganizationId('org-1') },
        );
      });
    });

    it('should handle save operations with tenant context', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      const entity = new TestEntity();
      entity.name = 'Test';

      repository.save.mockResolvedValue({
        ...entity,
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      } as any);

      await tenantContextService.runWithTenantContext(context, async () => {
        const scopedRepo = service.createTenantScopedRepository(repository);
        const saved = await scopedRepo.save(entity);

        expect(repository.save).toHaveBeenCalledWith({
          ...entity,
          organizationId: toOrganizationId('org-1'),
          companyId: toCompanyId('comp-1'),
        });
        expect(saved.organizationId).toBe(toOrganizationId('org-1'));
        expect(saved.companyId).toBe(toCompanyId('comp-1'));
      });
    });

    it('should handle delete operations with tenant filters', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, async () => {
        const scopedRepo = service.createTenantScopedRepository(repository);
        await scopedRepo.delete({ id: 'test-id' });

        expect(repository.delete).toHaveBeenCalledWith({
          id: 'test-id',
          organizationId: toOrganizationId('org-1'),
          companyId: toCompanyId('comp-1'),
        });
      });
    });

    it('should allow organization-only scope', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, async () => {
        const scopedRepo = service.createTenantScopedRepository(repository, {
          organizationOnly: true,
        });

        await scopedRepo.find();
        expect(repository.find).toHaveBeenCalledWith({
          where: {
            organizationId: toOrganizationId('org-1'),
          },
        });
      });
    });

    it('should handle super admin with cross-tenant access', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-admin'),
        companyId: toCompanyId('comp-admin'),
        isSuperAdmin: true,
      });

      await tenantContextService.runWithTenantContext(context, async () => {
        const scopedRepo = service.createTenantScopedRepository(repository, {
          allowCrossTenant: true,
        });

        await scopedRepo.find();
        // Super admin with cross-tenant should not add filters
        expect(repository.find).toHaveBeenCalledWith(undefined);
      });
    });
  });

  describe('buildTenantCacheKey', () => {
    it('should build cache key with organization and company', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, () => {
        const key = service.buildTenantCacheKey('products', 'list');
        expect(key).toBe('tenant:org-1:comp-1:products:list');
      });
    });

    it('should build cache key without suffix', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, () => {
        const key = service.buildTenantCacheKey('users');
        expect(key).toBe('tenant:org-1:comp-1:users');
      });
    });

    it('should build organization-only cache key', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, () => {
        const key = service.buildTenantCacheKey('settings', 'global', true);
        expect(key).toBe('tenant:org-1:settings:global');
      });
    });

    it('should handle system context', async () => {
      const context = TenantTestFactory.createSystemContext();

      await tenantContextService.runWithSystemContext(context, () => {
        const key = service.buildTenantCacheKey('system', 'data');
        expect(key).toBe('system:system:data');
      });
    });

    it('should throw error when no context exists', () => {
      expect(() => service.buildTenantCacheKey('test')).toThrow(
        'Context is required for cache key generation',
      );
    });
  });

  describe('invalidateTenantCache', () => {
    it('should invalidate cache for specific pattern', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      // Set up some cache entries
      await cacheManager.set('tenant:org-1:comp-1:products:1', { id: 1 });
      await cacheManager.set('tenant:org-1:comp-1:products:2', { id: 2 });
      await cacheManager.set('tenant:org-1:comp-1:users:1', { id: 1 });

      await tenantContextService.runWithTenantContext(context, async () => {
        await service.invalidateTenantCache('products');

        // Product cache should be cleared
        expect(cacheManager.del).toHaveBeenCalledWith(
          'tenant:org-1:comp-1:products:*',
        );
      });
    });

    it('should invalidate all tenant cache when no pattern provided', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, async () => {
        await service.invalidateTenantCache();

        expect(cacheManager.del).toHaveBeenCalledWith('tenant:org-1:comp-1:*');
      });
    });

    it('should handle organization-level cache invalidation', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      await tenantContextService.runWithTenantContext(context, async () => {
        await service.invalidateTenantCache('settings', true);

        expect(cacheManager.del).toHaveBeenCalledWith(
          'tenant:org-1:settings:*',
        );
      });
    });
  });

  describe('getCachedOrFetch', () => {
    it('should return cached value if exists', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      const cachedData = { id: 1, name: 'Cached Product' };
      cacheManager.get.mockResolvedValueOnce(cachedData);

      await tenantContextService.runWithTenantContext(context, async () => {
        const result = await service.getCachedOrFetch(
          'product:1',
          async () => ({ id: 1, name: 'Fresh Product' }),
          60,
        );

        expect(result).toEqual(cachedData);
        expect(cacheManager.get).toHaveBeenCalledWith(
          'tenant:org-1:comp-1:product:1',
        );
      });
    });

    it('should fetch and cache if not cached', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      cacheManager.get.mockResolvedValueOnce(undefined);
      const freshData = { id: 1, name: 'Fresh Product' };

      await tenantContextService.runWithTenantContext(context, async () => {
        const result = await service.getCachedOrFetch(
          'product:1',
          async () => freshData,
          60,
        );

        expect(result).toEqual(freshData);
        expect(cacheManager.set).toHaveBeenCalledWith(
          'tenant:org-1:comp-1:product:1',
          freshData,
          60,
        );
      });
    });

    it('should use wrap method for atomic operations', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      const freshData = { id: 1, name: 'Product' };
      cacheManager.wrap.mockResolvedValueOnce(freshData);

      await tenantContextService.runWithTenantContext(context, async () => {
        const result = await service.getCachedOrFetch(
          'product:1',
          async () => freshData,
          60,
        );

        expect(cacheManager.wrap).toHaveBeenCalledWith(
          'tenant:org-1:comp-1:product:1',
          expect.any(Function),
          60,
        );
        expect(result).toEqual(freshData);
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle entities without tenant fields gracefully', async () => {
      const context = TenantTestFactory.createTenantContext();
      const repository = createMockRepository();

      await tenantContextService.runWithTenantContext(context, () => {
        const scopedRepo = service.createTenantScopedRepository(repository, {
          skipTenantCheck: true,
        });

        scopedRepo.find();
        expect(repository.find).toHaveBeenCalledWith(undefined);
      });
    });

    it('should handle concurrent repository operations', async () => {
      const context1 = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
      });
      const context2 = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-2'),
      });

      const repository = createMockRepository<TestEntity>();
      repository.find.mockResolvedValue([]);

      const results = await Promise.all([
        tenantContextService.runWithTenantContext(context1, async () => {
          const scopedRepo = service.createTenantScopedRepository(repository);
          return scopedRepo.find();
        }),
        tenantContextService.runWithTenantContext(context2, async () => {
          const scopedRepo = service.createTenantScopedRepository(repository);
          return scopedRepo.find();
        }),
      ]);

      expect(repository.find).toHaveBeenCalledTimes(2);
      expect(repository.find).toHaveBeenCalledWith({
        where: expect.objectContaining({
          organizationId: toOrganizationId('org-1'),
        }),
      });
      expect(repository.find).toHaveBeenCalledWith({
        where: expect.objectContaining({
          organizationId: toOrganizationId('org-2'),
        }),
      });
    });

    it('should handle query builder with joins correctly', async () => {
      const context = TenantTestFactory.createTenantContext({
        organizationId: toOrganizationId('org-1'),
        companyId: toCompanyId('comp-1'),
      });

      const repository = createMockRepository<TestEntity>();
      const queryBuilder = repository.createQueryBuilder() as jest.Mocked<
        SelectQueryBuilder<TestEntity>
      >;

      await tenantContextService.runWithTenantContext(context, () => {
        service.applyTenantFilter(queryBuilder, 'entity');

        // Simulate joins
        queryBuilder.leftJoinAndSelect('entity.related', 'related');
        service.applyTenantFilter(queryBuilder, 'related');

        // Both entity and related should have filters
        const whereCallsCount = queryBuilder.andWhere.mock.calls.length;
        expect(whereCallsCount).toBeGreaterThanOrEqual(4); // 2 for entity, 2 for related
      });
    });
  });
});
