import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ITenantContext } from '../interfaces/tenant-context.interface';

interface RequestWithTenantContext {
  tenantContext: ITenantContext;
}

interface GraphQLContextWithRequest {
  req: RequestWithTenantContext;
}

export const TenantContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ITenantContext => {
    const type = ctx.getType();

    if (type === 'http') {
      const request = ctx.switchToHttp().getRequest<RequestWithTenantContext>();
      return request.tenantContext;
    } else {
      const gqlContext = GqlExecutionContext.create(ctx);
      const context = gqlContext.getContext<GraphQLContextWithRequest>();
      return context.req.tenantContext;
    }
  },
);
