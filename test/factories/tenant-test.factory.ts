import {
  ITenantContext,
  ISystemContext,
  OrganizationId,
  CompanyId,
  UserId,
  toOrganizationId,
  toCompanyId,
  toUserId,
} from '../../src/common/tenant/types/tenant-context.types';
import { Organization } from '../../src/modules/tenant/entities/organization.entity';
import { Company } from '../../src/modules/tenant/entities/company.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { UserRole } from '../../src/common/decorators/roles.decorator';

export interface MultiTenantTestData {
  organizations: Organization[];
  companies: Company[];
  users: User[];
  contexts: ITenantContext[];
}

export interface CrossTenantTestData {
  org1: {
    organization: Organization;
    companies: Company[];
    users: User[];
    context: ITenantContext;
  };
  org2: {
    organization: Organization;
    companies: Company[];
    users: User[];
    context: ITenantContext;
  };
  superAdmin: {
    user: User;
    context: ISystemContext;
  };
}

export class TenantTestFactory {
  private static idCounter = 1;

  static resetIdCounter(): void {
    this.idCounter = 1;
  }

  static createOrganization(overrides?: Partial<Organization>): Organization {
    const org = new Organization();
    org.id = toOrganizationId(`org-${this.idCounter++}`);
    org.name = overrides?.name || `Test Organization ${org.id}`;
    org.slug = overrides?.slug || `test-org-${org.id}`;
    org.email = overrides?.email || `admin@${org.slug}.com`;
    org.phone = overrides?.phone || '+1234567890';
    org.address = overrides?.address || '123 Test St';
    org.city = overrides?.city || 'Test City';
    org.state = overrides?.state || 'TS';
    org.country = overrides?.country || 'US';
    org.postalCode = overrides?.postalCode || '12345';
    org.timezone = overrides?.timezone || 'America/New_York';
    org.currency = overrides?.currency || 'USD';
    org.logoUrl = overrides?.logoUrl || null;
    org.website = overrides?.website || `https://${org.slug}.com`;
    org.settings = overrides?.settings || {};
    org.subscriptionTier = overrides?.subscriptionTier || 'professional';
    org.subscriptionStatus = overrides?.subscriptionStatus || 'active';
    org.subscriptionExpiresAt =
      overrides?.subscriptionExpiresAt || new Date('2025-12-31');
    org.trialEndsAt = overrides?.trialEndsAt || null;
    org.isActive =
      overrides?.isActive !== undefined ? overrides.isActive : true;
    org.createdAt = overrides?.createdAt || new Date();
    org.updatedAt = overrides?.updatedAt || new Date();
    org.companies = overrides?.companies || [];
    return org;
  }

  static createCompany(
    organizationId: OrganizationId,
    overrides?: Partial<Company>,
  ): Company {
    const company = new Company();
    company.id = toCompanyId(`comp-${this.idCounter++}`);
    company.organizationId = organizationId;
    company.name = overrides?.name || `Test Company ${company.id}`;
    company.code = overrides?.code || `TC${company.id}`;
    company.taxId = overrides?.taxId || `TAX${company.id}`;
    company.email = overrides?.email || `contact@company${company.id}.com`;
    company.phone = overrides?.phone || '+1234567890';
    company.address = overrides?.address || '456 Company Ave';
    company.city = overrides?.city || 'Company City';
    company.state = overrides?.state || 'CS';
    company.country = overrides?.country || 'US';
    company.postalCode = overrides?.postalCode || '54321';
    company.timezone = overrides?.timezone || 'America/New_York';
    company.currency = overrides?.currency || 'USD';
    company.logoUrl = overrides?.logoUrl || null;
    company.website = overrides?.website || `https://company${company.id}.com`;
    company.settings = overrides?.settings || {};
    company.isHeadquarters =
      overrides?.isHeadquarters !== undefined
        ? overrides.isHeadquarters
        : false;
    company.isActive =
      overrides?.isActive !== undefined ? overrides.isActive : true;
    company.createdAt = overrides?.createdAt || new Date();
    company.updatedAt = overrides?.updatedAt || new Date();
    return company;
  }

  static createUser(
    organizationId: OrganizationId,
    companyId: CompanyId | null,
    role: UserRole,
    overrides?: Partial<User>,
  ): User {
    const user = new User();
    user.id = `user-${this.idCounter++}`;
    user.organizationId = organizationId;
    user.companyId = companyId;
    user.email = overrides?.email || `user${user.id}@test.com`;
    user.firstName = overrides?.firstName || `First${user.id}`;
    user.lastName = overrides?.lastName || `Last${user.id}`;
    user.role = role;
    user.isActive =
      overrides?.isActive !== undefined ? overrides.isActive : true;
    user.emailVerified =
      overrides?.emailVerified !== undefined ? overrides.emailVerified : true;
    user.lastLoginAt = overrides?.lastLoginAt || null;
    user.createdAt = overrides?.createdAt || new Date();
    user.updatedAt = overrides?.updatedAt || new Date();
    return user;
  }

  static createTenantContext(
    overrides?: Partial<ITenantContext>,
  ): ITenantContext {
    const organizationId =
      overrides?.organizationId || toOrganizationId(`org-${this.idCounter++}`);
    const companyId =
      overrides?.companyId || toCompanyId(`comp-${this.idCounter++}`);
    const userId = overrides?.userId || toUserId(`user-${this.idCounter++}`);

    return {
      organizationId,
      companyId,
      userId,
      role: overrides?.role || UserRole.COMPANY_USER,
    };
  }

  static createSystemContext(
    overrides?: Partial<ISystemContext>,
  ): ISystemContext {
    return {
      type: 'system',
      organizationId: overrides?.organizationId,
      companyId: overrides?.companyId,
      userId: overrides?.userId,
      systemOperation: overrides?.systemOperation || 'system-operation',
    };
  }

  static createMultiTenantScenario(): MultiTenantTestData {
    // Create 2 organizations
    const org1 = this.createOrganization({ name: 'Alpha Corp' });
    const org2 = this.createOrganization({ name: 'Beta Inc' });

    // Create 2 companies per organization
    const org1Company1 = this.createCompany(org1.id, {
      name: 'Alpha HQ',
      isHeadquarters: true,
    });
    const org1Company2 = this.createCompany(org1.id, { name: 'Alpha Branch' });
    const org2Company1 = this.createCompany(org2.id, {
      name: 'Beta HQ',
      isHeadquarters: true,
    });
    const org2Company2 = this.createCompany(org2.id, { name: 'Beta Branch' });

    // Create users for each organization
    const org1Admin = this.createUser(
      org1.id,
      org1Company1.id,
      UserRole.COMPANY_ADMIN,
      {
        email: 'admin@alpha.com',
      },
    );
    const org1Manager = this.createUser(
      org1.id,
      org1Company1.id,
      UserRole.MANAGER,
      {
        email: 'manager@alpha.com',
      },
    );
    const org1User = this.createUser(
      org1.id,
      org1Company2.id,
      UserRole.COMPANY_USER,
      {
        email: 'user@alpha.com',
      },
    );

    const org2Admin = this.createUser(
      org2.id,
      org2Company1.id,
      UserRole.COMPANY_ADMIN,
      {
        email: 'admin@beta.com',
      },
    );
    const org2User = this.createUser(
      org2.id,
      org2Company2.id,
      UserRole.COMPANY_USER,
      {
        email: 'user@beta.com',
      },
    );

    // Create contexts
    const contexts: ITenantContext[] = [
      this.createTenantContext({
        organizationId: org1.id,
        companyId: org1Company1.id,
        userId: toUserId(org1Admin.id),
        role: UserRole.COMPANY_ADMIN,
      }),
      this.createTenantContext({
        organizationId: org2.id,
        companyId: org2Company1.id,
        userId: toUserId(org2Admin.id),
        role: UserRole.COMPANY_ADMIN,
      }),
    ];

    return {
      organizations: [org1, org2],
      companies: [org1Company1, org1Company2, org2Company1, org2Company2],
      users: [org1Admin, org1Manager, org1User, org2Admin, org2User],
      contexts,
    };
  }

  static createCrossTenantTestData(): CrossTenantTestData {
    const org1 = this.createOrganization({ name: 'Organization One' });
    const org2 = this.createOrganization({ name: 'Organization Two' });

    const org1Companies = [
      this.createCompany(org1.id, { name: 'Org1 Main', isHeadquarters: true }),
      this.createCompany(org1.id, { name: 'Org1 Branch' }),
    ];

    const org2Companies = [
      this.createCompany(org2.id, { name: 'Org2 Main', isHeadquarters: true }),
      this.createCompany(org2.id, { name: 'Org2 Branch' }),
    ];

    const org1Users = [
      this.createUser(org1.id, org1Companies[0].id, UserRole.COMPANY_ADMIN),
      this.createUser(org1.id, org1Companies[0].id, UserRole.COMPANY_USER),
    ];

    const org2Users = [
      this.createUser(org2.id, org2Companies[0].id, UserRole.COMPANY_ADMIN),
      this.createUser(org2.id, org2Companies[0].id, UserRole.COMPANY_USER),
    ];

    const superAdminUser = this.createUser(
      toOrganizationId('system'),
      null,
      UserRole.SUPER_ADMIN,
      { email: 'super@admin.com' },
    );

    return {
      org1: {
        organization: org1,
        companies: org1Companies,
        users: org1Users,
        context: this.createTenantContext({
          organizationId: org1.id,
          companyId: org1Companies[0].id,
          userId: toUserId(org1Users[0].id),
          role: UserRole.COMPANY_ADMIN,
        }),
      },
      org2: {
        organization: org2,
        companies: org2Companies,
        users: org2Users,
        context: this.createTenantContext({
          organizationId: org2.id,
          companyId: org2Companies[0].id,
          userId: toUserId(org2Users[0].id),
          role: UserRole.COMPANY_ADMIN,
        }),
      },
      superAdmin: {
        user: superAdminUser,
        context: this.createSystemContext({
          systemOperation: 'super-admin',
        }),
      },
    };
  }

  static createMockJwtPayload(context: ITenantContext) {
    return {
      sub: context.userId,
      organizationId: context.organizationId,
      companyId: context.companyId,
      role: context.userRole,
      permissions: context.permissions || [],
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 900, // 15 minutes
    };
  }
}
