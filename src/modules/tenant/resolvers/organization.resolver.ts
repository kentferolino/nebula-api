import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { OrganizationService } from '../services/organization.service';
import {
  OrganizationType,
  OrganizationStatsType,
} from '../types/organization.type';
import { CreateOrganizationInput } from '../dto/create-organization.input';
import { UpdateOrganizationInput } from '../dto/update-organization.input';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/decorators/roles.decorator';
import { AllowCrossTenant } from '../../../common/tenant/decorators/tenant-scope.decorator';
import { TenantScope } from '../../../common/tenant/decorators/tenant-scope.decorator';

@Resolver(() => OrganizationType)
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrganizationResolver {
  constructor(private readonly organizationService: OrganizationService) {}

  @Mutation(() => OrganizationType)
  @Roles(Role.SUPER_ADMIN)
  async createOrganization(
    @Args('input') input: CreateOrganizationInput,
  ): Promise<OrganizationType> {
    return this.organizationService.create(input);
  }

  @Query(() => [OrganizationType], { name: 'organizations' })
  @Roles(Role.SUPER_ADMIN)
  @AllowCrossTenant() // Super admin can see all organizations
  async findAllOrganizations(): Promise<OrganizationType[]> {
    return this.organizationService.findAll();
  }

  @Query(() => OrganizationType, { name: 'organization' })
  @TenantScope({ requireCompany: false }) // Organization-level access only
  async findOrganization(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<OrganizationType> {
    return this.organizationService.findOne(id);
  }

  @Query(() => OrganizationType, { name: 'organizationBySlug' })
  @TenantScope({ requireCompany: false })
  async findOrganizationBySlug(
    @Args('slug') slug: string,
  ): Promise<OrganizationType> {
    return this.organizationService.findBySlug(slug);
  }

  @Mutation(() => OrganizationType)
  @Roles(Role.SUPER_ADMIN, Role.ORGANIZATION_ADMIN)
  @TenantScope({ requireCompany: false })
  async updateOrganization(
    @Args('input') input: UpdateOrganizationInput,
  ): Promise<OrganizationType> {
    return this.organizationService.update(input);
  }

  @Mutation(() => Boolean)
  @Roles(Role.SUPER_ADMIN)
  async removeOrganization(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    return this.organizationService.remove(id);
  }

  @Query(() => OrganizationStatsType, { name: 'organizationStats' })
  @TenantScope({ requireCompany: false })
  async getOrganizationStats(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<OrganizationStatsType> {
    return this.organizationService.getOrganizationStats(id);
  }
}
