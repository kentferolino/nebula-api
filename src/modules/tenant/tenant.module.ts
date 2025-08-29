import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from './entities/organization.entity';
import { Company } from './entities/company.entity';
import { OrganizationService } from './services/organization.service';
import { CompanyService } from './services/company.service';
import { OrganizationResolver } from './resolvers/organization.resolver';
import { CompanyResolver } from './resolvers/company.resolver';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [TypeOrmModule.forFeature([Organization, Company]), AuthModule],
  providers: [
    OrganizationService,
    CompanyService,
    OrganizationResolver,
    CompanyResolver,
  ],
  exports: [OrganizationService, CompanyService],
})
export class TenantModule {}
