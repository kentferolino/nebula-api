import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ExecutionContext } from '@nestjs/common';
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
export function createMockRepository(): any {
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
  };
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
      getNext: jest.fn(() => jest.fn()),
    })),
    switchToRpc: jest.fn(),
    switchToWs: jest.fn(),
    getClass: jest.fn(),
    getHandler: jest.fn(),
    getArgs: jest.fn(),
    getArgByIndex: jest.fn(),
    getType: jest.fn(() => 'http'),
  } as any as ExecutionContext;
}

/**
 * Create a mock GraphQL ExecutionContext
 */
export function createMockGqlExecutionContext(
  user: any = null,
  tenantContext: ITenantContext | null = null,
): ExecutionContext {
  const request = {
    user,
    tenantContext,
  };

  const gqlContext = {
    req: request,
    tenantContext,
  };

  return {
    switchToHttp: jest.fn(() => ({
      getRequest: jest.fn(() => request),
      getResponse: jest.fn(),
      getNext: jest.fn(),
    })),
    switchToRpc: jest.fn(),
    switchToWs: jest.fn(),
    getClass: jest.fn(),
    getHandler: jest.fn(),
    getArgs: jest.fn(() => [{}, {}, gqlContext, {}]),
    getArgByIndex: jest.fn((index) => {
      const args = [{}, {}, gqlContext, {}];
      return args[index];
    }),
    getType: jest.fn(() => 'graphql'),
  } as any as ExecutionContext;
}

/**
 * Create a mock testing module with tenant entities
 */
export async function createMockTenantModule(
  providers: any[] = [],
): Promise<TestingModule> {
  return Test.createTestingModule({
    providers: [
      {
        provide: getRepositoryToken(Organization),
        useFactory: () => createMockRepository(),
      },
      {
        provide: getRepositoryToken(Company),
        useFactory: () => createMockRepository(),
      },
      ...providers,
    ],
  }).compile();
}

/**
 * Create an AsyncLocalStorage instance for testing
 */
export function createMockAsyncLocalStorage<T>(): AsyncLocalStorage<T> {
  const storage = new AsyncLocalStorage<T>();
  const mockRun = jest.spyOn(storage, 'run');
  const mockGetStore = jest.spyOn(storage, 'getStore');

  return {
    ...storage,
    run: mockRun,
    getStore: mockGetStore,
    enterWith: jest.fn(),
    disable: jest.fn(),
    exit: jest.fn(),
  } as any;
}

/**
 * Create a mock JWT payload
 */
export function createMockJwtPayload(overrides: any = {}) {
  return {
    sub: 'user-123',
    email: 'test@example.com',
    organizationId: 'org-123',
    companyId: 'comp-123',
    role: 'COMPANY_USER',
    permissions: [],
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 900,
    ...overrides,
  };
}

/**
 * Create a mock request object with tenant context
 */
export function createMockRequestWithTenant(
  tenantContext?: ITenantContext | ISystemContext,
  user?: any,
) {
  return {
    user: user || {
      id: 'user-123',
      email: 'test@example.com',
      organizationId: 'org-123',
      companyId: 'comp-123',
      role: 'COMPANY_USER',
    },
    tenantContext,
    headers: {},
    url: '/api/test',
    method: 'GET',
  };
}
