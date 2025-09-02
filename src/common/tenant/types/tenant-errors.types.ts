import {
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';

// Custom tenant-specific exceptions
export class TenantAccessDeniedException extends ForbiddenException {
  constructor(
    organizationId: string,
    companyId: string,
    userId: string,
    action?: string,
  ) {
    super({
      message: 'Access denied for tenant context',
      code: 'TENANT_ACCESS_DENIED',
      details: {
        organizationId,
        companyId,
        userId,
        action,
        timestamp: new Date().toISOString(),
      },
    });
  }
}

export class TenantContextMissingException extends BadRequestException {
  constructor(missingFields: string[]) {
    super({
      message: `Missing required tenant context: ${missingFields.join(', ')}`,
      code: 'TENANT_CONTEXT_INCOMPLETE',
      missingFields,
      timestamp: new Date().toISOString(),
    });
  }
}

export class InvalidTenantContextException extends UnauthorizedException {
  constructor(message?: string) {
    super({
      message: message || 'Invalid tenant context provided',
      code: 'INVALID_TENANT_CONTEXT',
      timestamp: new Date().toISOString(),
    });
  }
}

export class CrossTenantAccessException extends ForbiddenException {
  constructor(
    requestedOrganizationId: string,
    userOrganizationId: string,
    userId: string,
  ) {
    super({
      message: 'Cross-tenant access attempt detected',
      code: 'CROSS_TENANT_ACCESS',
      details: {
        requestedOrganizationId,
        userOrganizationId,
        userId,
        timestamp: new Date().toISOString(),
      },
    });
  }
}

export class TenantValidationException extends BadRequestException {
  constructor(message: string, details?: Record<string, any>) {
    super({
      message,
      code: 'TENANT_VALIDATION_FAILED',
      details,
      timestamp: new Date().toISOString(),
    });
  }
}
