export interface ITenantContext {
  organizationId: string;
  companyId: string;
  userId: string;
  role: string;
}

export interface IRequestWithTenant extends Request {
  tenantContext?: ITenantContext;
  user?: any;
}
