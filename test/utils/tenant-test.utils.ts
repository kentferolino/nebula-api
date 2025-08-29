import { Test, TestingModule } from '@nestjs/testing';
import { Repository } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import {
  ITenantContext,
  ISystemContext,
} from '../../src/common/tenant/types/tenant-context.types';
import { Organization } from '../../src/modules/tenant/entities/organization.entity';
import { Company } from '../../src/modules/tenant/entities/company.entity';
import { AsyncLocalStorage } from 'async_hooks';

/**
 * Create a mock repository for testing
 */
export function createMockRepository<T = any>(): jest.Mocked<Repository<T>> {
  return {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    findOneOrFail: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      innerJoin: jest.fn().mockReturnThis(),
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
      getOne: jest.fn(),
      getManyAndCount: jest.fn(),
      getCount: jest.fn(),
      getQuery: jest.fn(),
      getParameters: jest.fn(),
      setParameter: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      cache: jest.fn().mockReturnThis(),
    })),
    remove: jest.fn(),
    softDelete: jest.fn(),
    restore: jest.fn(),
    count: jest.fn(),
    increment: jest.fn(),
    decrement: jest.fn(),
    manager: {
      transaction: jest.fn((fn) => fn({} as any)),
    } as any,
  } as jest.Mocked<Repository<T>>;
}

/**
 * Create a mock ExecutionContext for HTTP requests
 */
export function createMockExecutionContext(
  request: any = {},
  response: any = {},
): ExecutionContext {
  return {
    switchToHttp: jest.fn(() => ({
      getRequest: jest.fn(() => request),
      getResponse: jest.fn(() => response),
      getNext: jest.fn(),
    })),
    switchToRpc: jest.fn(),
    switchToWs: jest.fn(),
    getType: jest.fn(() => 'http'),
    getClass: jest.fn(),
    getHandler: jest.fn(),
    getArgs: jest.fn(),
    getArgByIndex: jest.fn(),
  } as any;
}

/**
 * Create a mock GqlExecutionContext for GraphQL requests
 */
export function createMockGqlExecutionContext(
  user: any = null,
  tenantContext: ITenantContext | null = null,
): ExecutionContext {
  const context = {
    req: {
      user,
      tenantContext,
      headers: {},
    },
    user,
    tenantContext,
  };

  const gqlContext = GqlExecutionContext.create({
    getType: () => 'graphql',
    getClass: jest.fn(),
    getHandler: jest.fn(),
    getArgs: jest.fn(() => [{}, {}, context, {}]),
    getArgByIndex: jest.fn((index) => {
      const args = [{}, {}, context, {}];
      return args[index];
    }),
    switchToHttp: jest.fn(),
    switchToRpc: jest.fn(),
    switchToWs: jest.fn(),
  } as any);

  return gqlContext;
}

/**
 * Create a mock AsyncLocalStorage for testing
 */
export function createMockAsyncLocalStorage<T>(): jest.Mocked<
  AsyncLocalStorage<T>
> {
  let store: T | undefined;

  return {
    getStore: jest.fn(() => store),
    run: jest.fn((newStore, callback, ...args) => {
      const previousStore = store;
      store = newStore;
      try {
        return callback(...args);
      } finally {
        store = previousStore;
      }
    }),
    exit: jest.fn((callback, ...args) => {
      const previousStore = store;
      store = undefined;
      try {
        return callback(...args);
      } finally {
        store = previousStore;
      }
    }),
    enterWith: jest.fn((newStore) => {
      store = newStore;
    }),
    disable: jest.fn(),
  } as any;
}

/**
 * Helper to run a function with a mocked tenant context
 */
export async function runWithMockTenantContext<T>(
  context: ITenantContext | ISystemContext,
  fn: () => T | Promise<T>,
): Promise<T> {
  const asyncLocalStorage = createMockAsyncLocalStorage<
    ITenantContext | ISystemContext
  >();
  return asyncLocalStorage.run(context, fn);
}

/**
 * Create test module with common providers
 */
export async function createTenantTestModule(
  providers: any[] = [],
  imports: any[] = [],
): Promise<TestingModule> {
  return Test.createTestingModule({
    imports,
    providers: [
      {
        provide: getRepositoryToken(Organization),
        useValue: createMockRepository<Organization>(),
      },
      {
        provide: getRepositoryToken(Company),
        useValue: createMockRepository<Company>(),
      },
      ...providers,
    ],
  }).compile();
}

/**
 * Mock cache manager for testing
 */
export function createMockCacheManager() {
  const cache = new Map();

  return {
    get: jest.fn((key: string) => Promise.resolve(cache.get(key))),
    set: jest.fn((key: string, value: any, ttl?: number) => {
      cache.set(key, value);
      if (ttl) {
        setTimeout(() => cache.delete(key), ttl * 1000);
      }
      return Promise.resolve();
    }),
    del: jest.fn((key: string) => {
      cache.delete(key);
      return Promise.resolve();
    }),
    reset: jest.fn(() => {
      cache.clear();
      return Promise.resolve();
    }),
    wrap: jest.fn(async (key: string, fn: () => Promise<any>, ttl?: number) => {
      const cached = cache.get(key);
      if (cached) return cached;

      const value = await fn();
      cache.set(key, value);
      if (ttl) {
        setTimeout(() => cache.delete(key), ttl * 1000);
      }
      return value;
    }),
  };
}

/**
 * Assert that a query builder has tenant filters applied
 */
export function assertTenantFilters(
  queryBuilder: any,
  organizationId: string,
  companyId?: string,
): void {
  expect(queryBuilder.andWhere).toHaveBeenCalled();

  const calls = queryBuilder.andWhere.mock.calls;
  const hasOrgFilter = calls.some(
    (call: any[]) =>
      call[0].includes('organizationId') &&
      call[1]?.organizationId === organizationId,
  );

  expect(hasOrgFilter).toBe(true);

  if (companyId) {
    const hasCompanyFilter = calls.some(
      (call: any[]) =>
        call[0].includes('companyId') && call[1]?.companyId === companyId,
    );
    expect(hasCompanyFilter).toBe(true);
  }
}

/**
 * Create a JWT token for testing
 */
export function createTestJwtToken(payload: any): string {
  // Simple base64 encoding for testing - NOT for production use
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
  ).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = 'test-signature';
  return `${header}.${body}.${signature}`;
}

/**
 * Wait for async operations to complete
 */
export function waitForAsync(ms: number = 0): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Create mock logger for testing
 */
export function createMockLogger() {
  return {
    log: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    verbose: jest.fn(),
  };
}

/**
 * Assert error type and message
 */
export function assertError(
  error: unknown,
  expectedType: new (...args: any[]) => Error,
  expectedMessage?: string | RegExp,
): void {
  expect(error).toBeInstanceOf(expectedType);
  if (expectedMessage) {
    if (expectedMessage instanceof RegExp) {
      expect((error as Error).message).toMatch(expectedMessage);
    } else {
      expect((error as Error).message).toBe(expectedMessage);
    }
  }
}
