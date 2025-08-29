import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

interface RequestWithUser {
  user?: unknown;
}

interface GraphQLContextWithRequest {
  req: RequestWithUser;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const type = ctx.getType();

    if (type === 'http') {
      const request = ctx.switchToHttp().getRequest<RequestWithUser>();
      return request.user;
    } else {
      const gqlContext = GqlExecutionContext.create(ctx);
      const context = gqlContext.getContext<GraphQLContextWithRequest>();
      return context.req.user;
    }
  },
);
