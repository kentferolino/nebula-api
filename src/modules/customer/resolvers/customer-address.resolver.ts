import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CustomerAddressService } from '../services/customer-address.service';
import { CustomerProfileService } from '../services/customer-profile.service';
import { CustomerAddress } from '../entities/customer-address.entity';
import { CreateAddressInput } from '../dto/create-address.input';
import { UpdateAddressInput } from '../dto/update-address.input';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UserRole } from '../../auth/entities/user.entity';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { User } from '../../auth/entities/user.entity';
import { TenantContext } from '../../../common/tenant/decorators/tenant-context.decorator';
import type { ITenantContext } from '../../../common/tenant/interfaces/tenant-context.interface';
import { TenantGuard } from '../../../common/tenant/guards/tenant.guard';
import { toUserId } from '../../../common/types/branded-types';

@Resolver(() => CustomerAddress)
@UseGuards(JwtAuthGuard, RolesGuard, TenantGuard)
@Roles(UserRole.CUSTOMER)
export class CustomerAddressResolver {
  constructor(
    private readonly addressService: CustomerAddressService,
    private readonly profileService: CustomerProfileService,
  ) {}

  @Query(() => [CustomerAddress], { description: 'Get all customer addresses' })
  async customerAddresses(
    @CurrentUser() user: User,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<CustomerAddress[]> {
    if (!tenantContext.companyId) {
      throw new Error('Company context is required');
    }

    const profile = await this.profileService.findByUserId(
      toUserId(user.id),
      tenantContext.companyId,
    );

    if (!profile) {
      return [];
    }

    return this.addressService.findAllByCustomer(
      profile.id,
      tenantContext.companyId,
    );
  }

  @Query(() => CustomerAddress, {
    nullable: true,
    description: 'Get a specific address',
  })
  async customerAddress(
    @Args('id', { type: () => ID }) id: string,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<CustomerAddress> {
    if (!tenantContext.companyId) {
      throw new Error('Company context is required');
    }
    return this.addressService.findById(id, tenantContext.companyId);
  }

  @Mutation(() => CustomerAddress, { description: 'Create a new address' })
  async createCustomerAddress(
    @Args('input') input: CreateAddressInput,
    @CurrentUser() user: User,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<CustomerAddress> {
    if (!tenantContext.companyId) {
      throw new Error('Company context is required');
    }

    const profile = await this.profileService.findByUserId(
      toUserId(user.id),
      tenantContext.companyId,
    );

    if (!profile) {
      throw new Error('Customer profile not found');
    }

    return this.addressService.createAddress(
      profile.id,
      tenantContext.companyId,
      input,
    );
  }

  @Mutation(() => CustomerAddress, { description: 'Update an address' })
  async updateCustomerAddress(
    @Args('input') input: UpdateAddressInput,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<CustomerAddress> {
    if (!tenantContext.companyId) {
      throw new Error('Company context is required');
    }

    return this.addressService.updateAddress(
      input.id,
      tenantContext.companyId,
      input,
    );
  }

  @Mutation(() => Boolean, { description: 'Delete an address' })
  async deleteCustomerAddress(
    @Args('id', { type: () => ID }) id: string,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<boolean> {
    if (!tenantContext.companyId) {
      throw new Error('Company context is required');
    }

    await this.addressService.deleteAddress(id, tenantContext.companyId);
    return true;
  }

  @Mutation(() => CustomerAddress, { description: 'Set an address as default' })
  async setDefaultAddress(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: User,
    @TenantContext() tenantContext: ITenantContext,
  ): Promise<CustomerAddress> {
    if (!tenantContext.companyId) {
      throw new Error('Company context is required');
    }

    const profile = await this.profileService.findByUserId(
      toUserId(user.id),
      tenantContext.companyId,
    );

    if (!profile) {
      throw new Error('Customer profile not found');
    }

    return this.addressService.setDefaultAddress(
      id,
      tenantContext.companyId,
      profile.id,
    );
  }
}
