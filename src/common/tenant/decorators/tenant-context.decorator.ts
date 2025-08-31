import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ITenantContext } from '../interfaces/tenant-context.interface';

export const TenantContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ITenantContext => {
    const gqlContext = GqlExecutionContext.create(ctx);
    const request = gqlContext.getContext().req;

    if (!request.tenantContext) {
      throw new Error('Tenant context not found in request');
    }

    return request.tenantContext;
  },
);
