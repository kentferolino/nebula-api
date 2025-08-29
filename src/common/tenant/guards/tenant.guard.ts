import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { TenantContextService } from '../services/tenant-context.service';
import { IRequestWithTenant } from '../types/tenant-context.types';
import { UserRole } from '../../decorators/roles.decorator';
import { TenantContextMissingException } from '../types/tenant-errors.types';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tenantContextService: TenantContextService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Check if cross-tenant access is allowed (for super admins)
    const allowCrossTenant = this.reflector.getAllAndOverride<boolean>(
      'allow-cross-tenant',
      [context.getHandler(), context.getClass()],
    );

    // Get request based on context type
    const request = this.getRequest(context);

    if (!request.user) {
      throw new UnauthorizedException('Authentication required');
    }

    const user = request.user;

    // Super admins can access cross-tenant if explicitly allowed
    if (
      allowCrossTenant &&
      (user as Record<string, unknown>).role === UserRole.SUPER_ADMIN
    ) {
      // Don't enforce tenant context for super admins
      return true;
    }

    // Check if tenant context is required
    const requireTenant =
      this.reflector.getAllAndOverride<boolean>('require-tenant', [
        context.getHandler(),
        context.getClass(),
      ]) ?? true; // Default to requiring tenant context

    if (!requireTenant) {
      return true;
    }

    // Validate tenant context exists
    const hasTenantContext = this.tenantContextService.hasTenantContext();

    if (!hasTenantContext) {
      // Check if context is attached to request (for compatibility)
      const tenantContext = (request as Record<string, unknown>).tenantContext;

      if (!tenantContext) {
        throw new TenantContextMissingException(['tenantContext']);
      }

      // If context is on request but not in AsyncLocalStorage, something went wrong
      throw new UnauthorizedException(
        'Tenant context not properly initialized',
      );
    }

    // Get tenant context to validate it
    const tenantContext = this.tenantContextService.getTenantContext();

    // Verify user has access to the tenant context
    if (
      user.organizationId &&
      user.organizationId !== tenantContext.organizationId
    ) {
      throw new UnauthorizedException(
        'User does not have access to this organization',
      );
    }

    if (user.companyId && user.companyId !== tenantContext.companyId) {
      throw new UnauthorizedException(
        'User does not have access to this company',
      );
    }

    // Attach tenant context to GraphQL context if applicable
    if (context.getType() === ('graphql' as any)) {
      const ctx = GqlExecutionContext.create(context);
      const gqlContext = ctx.getContext();
      gqlContext.tenantContext = tenantContext;
    }

    return true;
  }

  private getRequest(context: ExecutionContext): IRequestWithTenant {
    const type = context.getType();

    if (type === 'http') {
      return context.switchToHttp().getRequest<IRequestWithTenant>();
    } else if (type === ('graphql' as any)) {
      const ctx = GqlExecutionContext.create(context);
      const context = ctx.getContext();
      return context.req;
    }

    throw new Error(`Unsupported execution context type: ${type}`);
  }
}
