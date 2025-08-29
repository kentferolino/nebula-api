import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import {
  Repository,
  SelectQueryBuilder,
  FindManyOptions,
  FindOneOptions,
  DeepPartial,
} from 'typeorm';
import { TenantEntity } from '../../entities/tenant.entity';
import { TenantContextService } from './tenant-context.service';
import { ITenantContext } from '../types/tenant-context.types';
import { TenantContextMissingException } from '../types/tenant-errors.types';
import { UserRole } from '../../decorators/roles.decorator';

export interface TenantQueryOptions {
  requireCompany?: boolean;
  allowCrossTenant?: boolean;
  cache?: boolean;
  cacheTTL?: number;
}

@Injectable()
export class TenantQueryBuilderService {
  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly tenantContextService: TenantContextService,
  ) {}

  /**
   * Apply tenant filtering to a query builder
   */
  applyTenantFilter<T extends TenantEntity>(
    queryBuilder: SelectQueryBuilder<T>,
    options: TenantQueryOptions = {},
  ): SelectQueryBuilder<T> {
    const { requireCompany = true, allowCrossTenant = false } = options;

    // Get tenant context
    const tenantContext = this.getTenantContextForQuery(allowCrossTenant);

    if (!tenantContext) {
      // No filtering for super admin with cross-tenant access
      return queryBuilder;
    }

    // Apply organization filter
    queryBuilder.andWhere(
      `${queryBuilder.alias}.organizationId = :organizationId`,
      { organizationId: tenantContext.organizationId },
    );

    // Apply company filter if required
    if (requireCompany && tenantContext.companyId) {
      queryBuilder.andWhere(`${queryBuilder.alias}.companyId = :companyId`, {
        companyId: tenantContext.companyId,
      });
    }

    return queryBuilder;
  }

  /**
   * Create a tenant-scoped repository wrapper
   */
  createTenantRepository<T extends TenantEntity>(
    repository: Repository<T>,
    options: TenantQueryOptions = {},
  ) {
    const tenantContext = this.getTenantContextForQuery(
      options.allowCrossTenant,
    );

    return {
      /**
       * Find entities with automatic tenant filtering
       */
      find: async (findOptions: FindManyOptions<T> = {}): Promise<T[]> => {
        if (!tenantContext) {
          // Super admin with cross-tenant access
          return repository.find(findOptions);
        }

        const tenantConditions = this.buildTenantConditions(
          tenantContext,
          options.requireCompany ?? true,
        );

        const mergedOptions: FindManyOptions<T> = {
          ...findOptions,
          where: {
            ...findOptions.where,
            ...tenantConditions,
          },
        };

        // Check cache if enabled
        if (options.cache) {
          const cacheKey = this.generateCacheKey(
            repository.metadata.name,
            tenantContext,
            mergedOptions,
          );

          const cached = await this.cacheManager.get<T[]>(cacheKey);
          if (cached) return cached;

          const result = await repository.find(mergedOptions);

          await this.cacheManager.set(
            cacheKey,
            result,
            options.cacheTTL || 300000, // 5 minutes default
          );

          return result;
        }

        return repository.find(mergedOptions);
      },

      /**
       * Find one entity with automatic tenant filtering
       */
      findOne: async (findOptions: FindOneOptions<T>): Promise<T | null> => {
        if (!tenantContext) {
          return repository.findOne(findOptions);
        }

        const tenantConditions = this.buildTenantConditions(
          tenantContext,
          options.requireCompany ?? true,
        );

        const mergedOptions: FindOneOptions<T> = {
          ...findOptions,
          where: {
            ...findOptions.where,
            ...tenantConditions,
          },
        };

        return repository.findOne(mergedOptions);
      },

      /**
       * Save entity with automatic tenant context
       */
      save: async (entity: DeepPartial<T>): Promise<T> => {
        if (tenantContext) {
          // Ensure tenant context is set on the entity
          const entityWithTenant = entity as any;
          entityWithTenant.organizationId = tenantContext.organizationId;
          if (options.requireCompany ?? true) {
            entityWithTenant.companyId = tenantContext.companyId;
          }
        }
        return repository.save(entity as any);
      },

      /**
       * Create entity with automatic tenant context
       */
      create: (entityLike: DeepPartial<T>): T => {
        if (tenantContext) {
          // Add tenant context to entity
          const entityWithTenant = entityLike as any;
          entityWithTenant.organizationId = tenantContext.organizationId;
          if (options.requireCompany ?? true) {
            entityWithTenant.companyId = tenantContext.companyId;
          }
        }
        return repository.create(entityLike);
      },

      /**
       * Delete with tenant validation
       */
      delete: async (criteria: any): Promise<any> => {
        if (!tenantContext) {
          return repository.delete(criteria);
        }

        const tenantConditions = this.buildTenantConditions(
          tenantContext,
          options.requireCompany ?? true,
        );

        return repository.delete({
          ...(criteria as any),
          ...tenantConditions,
        });
      },

      /**
       * Count with tenant filtering
       */
      count: async (options?: FindManyOptions<T>): Promise<number> => {
        if (!tenantContext) {
          return repository.count(options);
        }

        const tenantConditions = this.buildTenantConditions(
          tenantContext,
          true, // Default requireCompany to true for count
        );

        const mergedOptions: FindManyOptions<T> = {
          ...options,
          where: {
            ...(options?.where as any),
            ...tenantConditions,
          },
        };

        return repository.count(mergedOptions);
      },

      /**
       * Create query builder with automatic tenant filtering
       */
      createQueryBuilder: (alias: string): SelectQueryBuilder<T> => {
        const qb = repository.createQueryBuilder(alias);
        return this.applyTenantFilter(qb, options);
      },
    };
  }

  /**
   * Find with caching and tenant filtering
   */
  async findWithCache<T extends TenantEntity>(
    repository: Repository<T>,
    options: FindManyOptions<T> & TenantQueryOptions = {},
  ): Promise<T[]> {
    const { cache = true, cacheTTL = 300000, ...findOptions } = options;

    const tenantRepo = this.createTenantRepository(repository, options);

    if (!cache) {
      return tenantRepo.find(findOptions);
    }

    const tenantContext = this.getTenantContextForQuery(
      options.allowCrossTenant,
    );
    const cacheKey = this.generateCacheKey(
      repository.metadata.name,
      tenantContext,
      findOptions,
    );

    const cached = await this.cacheManager.get<T[]>(cacheKey);
    if (cached) return cached;

    const result = await tenantRepo.find(findOptions);
    await this.cacheManager.set(cacheKey, result, cacheTTL);

    return result;
  }

  /**
   * Clear cache for a specific tenant
   */
  async clearTenantCache(_entityName?: string): Promise<void> {
    // Note: This is a simplified version. In production, you'd need
    // a cache manager that supports pattern-based deletion
    // For now, we'll just clear all cache entries
    // Most cache managers don't have a reset method, so we'll comment this out
    // await this.cacheManager.reset();
  }

  /**
   * Get tenant context for query, handling super admin access
   */
  private getTenantContextForQuery(
    allowCrossTenant?: boolean,
  ): ITenantContext | null {
    try {
      const context = this.tenantContextService.getTenantContext();

      // Super admin with cross-tenant access
      if (allowCrossTenant && (context.role as any) === UserRole.SUPER_ADMIN) {
        return null;
      }

      return context;
    } catch (error) {
      if (error instanceof TenantContextMissingException) {
        // Check if we're in a system context
        if (this.tenantContextService.hasSystemContext()) {
          return null;
        }
      }
      throw error;
    }
  }

  /**
   * Build tenant conditions for queries
   */
  private buildTenantConditions(
    tenantContext: ITenantContext,
    requireCompany: boolean,
  ): Record<string, any> {
    const conditions: Record<string, any> = {
      organizationId: tenantContext.organizationId,
    };

    if (requireCompany) {
      conditions.companyId = tenantContext.companyId;
    }

    return conditions;
  }

  /**
   * Generate cache key with tenant context
   */
  private generateCacheKey(
    entityName: string,
    tenantContext: ITenantContext | null,
    options: any,
  ): string {
    if (!tenantContext) {
      return `global:${entityName}:${JSON.stringify(options)}`;
    }

    return `tenant:${tenantContext.organizationId}:${tenantContext.companyId}:${entityName}:${JSON.stringify(options)}`;
  }
}
