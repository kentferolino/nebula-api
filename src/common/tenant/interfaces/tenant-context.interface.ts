import type { OrganizationId, CompanyId } from '../../types/branded-types';

export interface ITenantContext {
  organizationId?: OrganizationId;
  companyId?: CompanyId;
}
