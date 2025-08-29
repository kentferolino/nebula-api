import { Injectable, Scope } from '@nestjs/common';
import { UserRole } from '../../decorators/roles.decorator';
import { AsyncLocalStorage } from 'async_hooks';
import {
  ITenantContext,
  ISystemContext,
  isTenantContext,
  isSystemContext,
} from '../types/tenant-context.types';
import {
  TenantContextMissingException,
  InvalidTenantContextException,
} from '../types/tenant-errors.types';

type ContextType = ITenantContext | ISystemContext;

@Injectable({ scope: Scope.DEFAULT })
export class TenantContextService {
  private readonly asyncLocalStorage = new AsyncLocalStorage<ContextType>();

  /**
   * Set the tenant context for the current async execution
   */
  setTenantContext(context: ITenantContext): void {
    if (!isTenantContext(context)) {
      throw new InvalidTenantContextException(
        'Invalid tenant context provided',
      );
    }
    const store = this.asyncLocalStorage.getStore();
    if (store) {
      // Update existing store
      Object.assign(store, context);
    }
  }

  /**
   * Set system context for background jobs
   */
  setSystemContext(context: ISystemContext): void {
    if (!isSystemContext(context)) {
      throw new InvalidTenantContextException(
        'Invalid system context provided',
      );
    }
    const store = this.asyncLocalStorage.getStore();
    if (store) {
      Object.assign(store, context);
    }
  }

  /**
   * Get the current tenant context
   * @throws TenantContextMissingException if no context is available
   */
  getTenantContext(): ITenantContext {
    const context = this.asyncLocalStorage.getStore();

    if (!context) {
      throw new TenantContextMissingException(['tenantContext']);
    }

    if (isSystemContext(context)) {
      if (context.type === 'system') {
        throw new InvalidTenantContextException(
          'System context cannot be used as tenant context',
        );
      }
      // Convert system context with tenant info to tenant context
      if (context.organizationId && context.companyId && context.userId) {
        return {
          organizationId: context.organizationId,
          companyId: context.companyId,
          userId: context.userId,
          role: 'system' as UserRole, // System operations have special role
        };
      }
    }

    if (!isTenantContext(context)) {
      throw new TenantContextMissingException([
        'organizationId',
        'companyId',
        'userId',
        'role',
      ]);
    }

    return context;
  }

  /**
   * Get the current context (tenant or system)
   */
  getContext(): ContextType | undefined {
    return this.asyncLocalStorage.getStore();
  }

  /**
   * Check if tenant context exists
   */
  hasTenantContext(): boolean {
    try {
      this.getTenantContext();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if system context exists
   */
  hasSystemContext(): boolean {
    const context = this.asyncLocalStorage.getStore();
    return isSystemContext(context);
  }

  /**
   * Run a function with a specific tenant context
   */
  async runWithTenantContext<T>(
    context: ITenantContext,
    fn: () => Promise<T>,
  ): Promise<T> {
    if (!isTenantContext(context)) {
      throw new InvalidTenantContextException(
        'Invalid tenant context provided',
      );
    }
    return this.asyncLocalStorage.run(context, fn);
  }

  /**
   * Run a function with system context
   */
  async runWithSystemContext<T>(
    context: ISystemContext,
    fn: () => Promise<T>,
  ): Promise<T> {
    if (!isSystemContext(context)) {
      throw new InvalidTenantContextException(
        'Invalid system context provided',
      );
    }
    return this.asyncLocalStorage.run(context, fn);
  }

  /**
   * Run a function without any context (for public endpoints)
   */
  async runWithoutContext<T>(fn: () => Promise<T>): Promise<T> {
    return this.asyncLocalStorage.run(undefined as never, fn);
  }

  /**
   * Get organization ID from current context
   */
  getOrganizationId(): string | undefined {
    const context = this.getContext();
    if (isTenantContext(context)) {
      return context.organizationId;
    }
    if (isSystemContext(context) && context.type === 'tenant') {
      return context.organizationId;
    }
    return undefined;
  }

  /**
   * Get company ID from current context
   */
  getCompanyId(): string | undefined {
    const context = this.getContext();
    if (isTenantContext(context)) {
      return context.companyId;
    }
    if (isSystemContext(context) && context.type === 'tenant') {
      return context.companyId;
    }
    return undefined;
  }

  /**
   * Get user ID from current context
   */
  getUserId(): string | undefined {
    const context = this.getContext();
    if (isTenantContext(context)) {
      return context.userId;
    }
    if (isSystemContext(context) && context.userId) {
      return context.userId;
    }
    return undefined;
  }

  /**
   * Clear the current context
   */
  clearContext(): void {
    // AsyncLocalStorage doesn't have a direct clear method
    // Context is automatically cleared when async execution completes
  }
}
