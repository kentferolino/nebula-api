import {
  Resolver,
  Query,
  Mutation,
  Args,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CustomerService } from '../services/customer.service';
import { CustomerProfile } from '../entities/customer-profile.entity';
import { RegisterCustomerInput } from '../dto/register-customer.input';
import { UpdateCustomerProfileInput } from '../dto/update-customer-profile.input';
import { AuthResponse } from '../../auth/dto/auth.response';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UserRole } from '../../auth/entities/user.entity';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { User } from '../../auth/entities/user.entity';
import { TenantContext } from '../../../common/tenant/decorators/tenant-context.decorator';
import type { ITenantContext } from '../../../common/tenant/interfaces/tenant-context.interface';
import { TenantGuard } from '../../../common/tenant/guards/tenant.guard';
import { Public } from '../../auth/decorators/public.decorator';

@Resolver(() => CustomerProfile)
export class CustomerResolver {
  constructor(private readonly customerService: CustomerService) {}

  @Public()
  @Mutation(() => AuthResponse, { description: 'Register a new customer' })
  @UseGuards(TenantGuard)
  async registerCustomer(
    @Args('input') input: RegisterCustomerInput,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<AuthResponse> {
    return this.customerService.registerCustomer(input, tenantContext);
  }

  @Query(() => CustomerProfile, { description: 'Get current customer profile' })
  @UseGuards(JwtAuthGuard, RolesGuard, TenantGuard)
  @Roles(UserRole.CUSTOMER)
  async customerProfile(
    @CurrentUser() user: User,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<CustomerProfile> {
    return this.customerService.getCustomerProfile(
      user.id,
      tenantContext.companyId as string,
    );
  }

  @Mutation(() => CustomerProfile, { description: 'Update customer profile' })
  @UseGuards(JwtAuthGuard, RolesGuard, TenantGuard)
  @Roles(UserRole.CUSTOMER)
  async updateCustomerProfile(
    @Args('input') input: UpdateCustomerProfileInput,
    @CurrentUser() user: User,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<CustomerProfile> {
    return this.customerService.updateCustomerProfile(
      user.id,
      tenantContext.companyId as string,
      input,
    );
  }

  @Mutation(() => Boolean, { description: 'Deactivate customer account' })
  @UseGuards(JwtAuthGuard, RolesGuard, TenantGuard)
  @Roles(UserRole.CUSTOMER)
  async deactivateCustomerAccount(
    @CurrentUser() user: User,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<boolean> {
    await this.customerService.deactivateCustomer(
      user.id,
      tenantContext.companyId as string,
    );
    return true;
  }

  @ResolveField(() => String, { description: 'Full name of the customer' })
  fullName(@Parent() profile: CustomerProfile): string {
    if (profile.user) {
      const { firstName, lastName } = profile.user;
      return [firstName, lastName].filter(Boolean).join(' ');
    }
    return '';
  }

  @ResolveField(() => String, {
    nullable: true,
    description: 'Primary address formatted',
  })
  primaryAddress(@Parent() profile: CustomerProfile): string | null {
    if (profile.addresses && profile.addresses.length > 0) {
      const defaultAddress = profile.addresses.find((addr) => addr.isDefault);
      const address = defaultAddress || profile.addresses[0];

      const parts = [
        address.street,
        address.street2,
        `${address.city}, ${address.state} ${address.postalCode}`,
        address.country,
      ].filter(Boolean);

      return parts.join(', ');
    }
    return null;
  }

  @ResolveField(() => Number, { description: 'Number of active addresses' })
  addressCount(@Parent() profile: CustomerProfile): number {
    return profile.addresses?.filter((addr) => addr.isActive)?.length || 0;
  }
}
