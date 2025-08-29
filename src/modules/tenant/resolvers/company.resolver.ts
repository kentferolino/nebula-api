import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CompanyService } from '../services/company.service';
import { CompanyType, CompanyStatsType } from '../types/company.type';
import { CreateCompanyInput } from '../dto/create-company.input';
import { UpdateCompanyInput } from '../dto/update-company.input';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../../auth/strategies/jwt.strategy';
import { TenantScope } from '../../../common/tenant/decorators/tenant-scope.decorator';

@Resolver(() => CompanyType)
@UseGuards(JwtAuthGuard, RolesGuard)
export class CompanyResolver {
  constructor(private readonly companyService: CompanyService) {}

  @Mutation(() => CompanyType)
  @Roles(Role.SUPER_ADMIN, Role.ORGANIZATION_ADMIN)
  @TenantScope({ requireCompany: false }) // Creating a company doesn't require company context
  async createCompany(
    @Args('input') input: CreateCompanyInput,
  ): Promise<CompanyType> {
    return this.companyService.create(input);
  }

  @Query(() => [CompanyType], { name: 'companies' })
  @TenantScope({ requireCompany: false }) // Organization-level query
  async findAllCompanies(
    @Args('organizationId', { type: () => ID, nullable: true })
    organizationId?: string,
  ): Promise<CompanyType[]> {
    return this.companyService.findAll(organizationId);
  }

  @Query(() => [CompanyType], { name: 'companiesByOrganization' })
  @TenantScope({ requireCompany: false })
  async findCompaniesByOrganization(
    @Args('organizationId', { type: () => ID }) organizationId: string,
  ): Promise<CompanyType[]> {
    return this.companyService.findAllByOrganization(organizationId);
  }

  @Query(() => CompanyType, { name: 'company' })
  @TenantScope({ requireCompany: false })
  async findCompany(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<CompanyType> {
    return this.companyService.findOne(id);
  }

  @Query(() => CompanyType, { name: 'companyByCode' })
  @TenantScope({ requireCompany: false })
  async findCompanyByCode(
    @Args('organizationId', { type: () => ID }) organizationId: string,
    @Args('code') code: string,
  ): Promise<CompanyType> {
    return this.companyService.findByCode(organizationId, code);
  }

  @Mutation(() => CompanyType)
  @Roles(Role.SUPER_ADMIN, Role.ORGANIZATION_ADMIN, Role.COMPANY_ADMIN)
  @TenantScope({ requireCompany: false })
  async updateCompany(
    @Args('input') input: UpdateCompanyInput,
  ): Promise<CompanyType> {
    return this.companyService.update(input);
  }

  @Mutation(() => Boolean)
  @Roles(Role.SUPER_ADMIN, Role.ORGANIZATION_ADMIN)
  @TenantScope({ requireCompany: false })
  async removeCompany(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    return this.companyService.remove(id);
  }

  @Mutation(() => CompanyType)
  @Roles(Role.SUPER_ADMIN, Role.ORGANIZATION_ADMIN)
  @TenantScope({ requireCompany: false })
  async toggleCompanyActive(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<CompanyType> {
    return this.companyService.toggleActive(id);
  }

  @Query(() => CompanyStatsType, { name: 'companyStats' })
  @TenantScope({ requireCompany: false })
  async getCompanyStats(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<CompanyStatsType> {
    return this.companyService.getCompanyStats(id);
  }

  @Query(() => [CompanyType], { name: 'myCompanies' })
  @TenantScope({ requireCompany: false }) // User-based query with organization context
  async getMyCompanies(
    @CurrentUser() user: JwtPayload,
  ): Promise<CompanyType[]> {
    // This will be enhanced when we implement user-company relationships
    if (user.organizationId) {
      return this.companyService.findAllByOrganization(user.organizationId);
    }
    return [];
  }
}
