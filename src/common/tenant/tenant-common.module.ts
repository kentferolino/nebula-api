import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Company } from '../../modules/tenant/entities/company.entity';
import { Organization } from '../../modules/tenant/entities/organization.entity';
import { TenantContextService } from './services/tenant-context.service';
import { TenantQueryBuilderService } from './services/tenant-query-builder.service';
import { TenantContextMiddleware } from './middleware/tenant-context.middleware';
import { TenantGuard } from './guards/tenant.guard';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Company, Organization])],
  providers: [
    TenantContextService,
    TenantQueryBuilderService,
    TenantContextMiddleware,
    TenantGuard,
  ],
  exports: [
    TenantContextService,
    TenantQueryBuilderService,
    TenantContextMiddleware,
    TenantGuard,
    TypeOrmModule,
  ],
})
export class TenantCommonModule {}
