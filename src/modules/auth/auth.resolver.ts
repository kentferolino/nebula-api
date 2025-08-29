import { Resolver, Mutation, Query, Args, Context } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginInput } from './dto/login.input';
import { RegisterInput } from './dto/register.input';
import { AuthResponse, UserType } from './dto/auth.response';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import type {
  AuthUser,
  GraphQLContext,
} from './interfaces/auth-user.interface';

@Resolver()
export class AuthResolver {
  constructor(private authService: AuthService) {}

  @Public()
  @Mutation(() => AuthResponse)
  async register(@Args('input') registerInput: RegisterInput) {
    return this.authService.register(registerInput);
  }

  @Public()
  @Mutation(() => AuthResponse)
  async login(
    @Args('input') loginInput: LoginInput,
    @Context() context: GraphQLContext,
  ) {
    const req = context.req;
    const userAgent = req.headers['user-agent'];
    const ipAddress = req.ip || req.connection?.remoteAddress;

    return this.authService.login(loginInput, userAgent, ipAddress);
  }

  @UseGuards(JwtAuthGuard)
  @Mutation(() => Boolean)
  async logout(
    @CurrentUser() user: AuthUser,
    @Args('refreshToken') refreshToken: string,
  ) {
    const result = await this.authService.logout(user.id, refreshToken);
    return result.success;
  }

  @Public()
  @Mutation(() => AuthResponse)
  async refreshToken(@Args('refreshToken') refreshToken: string) {
    const decoded = this.parseJwt(refreshToken);
    if (!decoded || !decoded.sub) {
      throw new Error('Invalid refresh token');
    }

    return this.authService.refreshTokens(decoded.sub, refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => UserType)
  async me(@CurrentUser() user: AuthUser) {
    return this.authService.validateUser(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Mutation(() => Boolean)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Args('currentPassword') currentPassword: string,
    @Args('newPassword') newPassword: string,
  ) {
    const result = await this.authService.changePassword(
      user.id,
      currentPassword,
      newPassword,
    );
    return result.success;
  }

  @UseGuards(JwtAuthGuard)
  @Mutation(() => Boolean)
  async revokeAllTokens(@CurrentUser() user: AuthUser) {
    const result = await this.authService.revokeAllRefreshTokens(user.id);
    return result.success;
  }

  private parseJwt(token: string): { sub?: string } | null {
    try {
      const base64Payload = token.split('.')[1];
      const payload = Buffer.from(base64Payload, 'base64');
      return JSON.parse(payload.toString()) as { sub?: string };
    } catch {
      return null;
    }
  }
}
