import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Role, ROLES_KEY } from '../../../common/decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    // Get user from GraphQL context
    const ctx = GqlExecutionContext.create(context);
    const request = ctx.getContext<{ req: { user?: { role: string } } }>().req;
    const user = request.user;

    if (!user) {
      return false;
    }

    // Check if user has any of the required roles (compare as strings)
    return requiredRoles.some((role) => user.role === role.toString());
  }
}
