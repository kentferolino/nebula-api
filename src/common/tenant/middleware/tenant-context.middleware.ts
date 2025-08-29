import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from '../../../modules/tenant/entities/company.entity';
import { TenantContextService } from '../services/tenant-context.service';
import {
  ITenantContext,
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../types/tenant-context.types';
import {
  TenantContextMissingException,
  TenantValidationException,
} from '../types/tenant-errors.types';
import { UserRole } from '../../decorators/roles.decorator';

interface RequestWithUser extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    organizationId?: string;
    companyId?: string;
  };
}

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TenantContextMiddleware.name);

  constructor(
    private readonly tenantContextService: TenantContextService,
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
  ) {}

  async use(
    req: RequestWithUser,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    // Skip tenant context for public endpoints
    if (!req.user) {
      return next();
    }

    try {
      const user = req.user;

      // Extract tenant information from JWT payload
      const { organizationId, companyId, id: userId, role } = user;

      // Super admins may not have tenant context
      if (
        (role as any) === UserRole.SUPER_ADMIN &&
        (!organizationId || !companyId)
      ) {
        this.logger.debug('Super admin access without tenant context', {
          userId,
        });
        return next();
      }

      // Validate required tenant context for non-super admins
      if (!organizationId || !companyId) {
        const missingFields = [];
        if (!organizationId) missingFields.push('organizationId');
        if (!companyId) missingFields.push('companyId');

        throw new TenantContextMissingException(missingFields);
      }

      // Validate tenant access
      const isValidAccess = await this.validateTenantAccess(
        organizationId,
        companyId,
      );

      if (!isValidAccess) {
        throw new TenantValidationException('Invalid tenant access', {
          organizationId,
          companyId,
          userId,
        });
      }

      // Create tenant context with branded types
      const tenantContext: ITenantContext = {
        organizationId: toOrganizationId(organizationId),
        companyId: toCompanyId(companyId),
        userId: toUserId(userId),
        role: role as any as UserRole,
      };

      // Run the rest of the request with tenant context
      await this.tenantContextService.runWithTenantContext(
        tenantContext,
        () => {
          // Attach to request for compatibility
          (req as Record<string, unknown>).tenantContext = tenantContext;
          next();
          return Promise.resolve();
        },
      );
    } catch (error) {
      this.logger.error('Tenant context middleware failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
        path: req.path,
      });

      // Pass error to next middleware
      next(error);
    }
  }

  /**
   * Validate that the company exists and belongs to the organization
   */
  private async validateTenantAccess(
    organizationId: string,
    companyId: string,
  ): Promise<boolean> {
    try {
      const company = await this.companyRepository.findOne({
        where: {
          id: companyId,
          organizationId: organizationId,
        },
      });

      return !!company;
    } catch (error) {
      this.logger.warn('Tenant access validation failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        organizationId,
        companyId,
      });
      return false;
    }
  }
}
