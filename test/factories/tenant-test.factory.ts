import {
  ITenantContext,
  ISystemContext,
  OrganizationId,
  CompanyId,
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
    org.id = `org-${this.idCounter++}` as any;
    org.name = overrides?.name || `Test Organization ${org.id}`;
    org.slug = overrides?.slug || `test-org-${org.id}`;
    org.email = overrides?.email || `admin@${org.slug}.com`;
    org.settings = overrides?.settings || {};
    org.subscriptionPlan = overrides?.subscriptionPlan || ('free' as any);
    org.subscriptionStatus = overrides?.subscriptionStatus || ('active' as any);
    org.stripeCustomerId = overrides?.stripeCustomerId || undefined;
    org.stripeSubscriptionId = overrides?.stripeSubscriptionId || undefined;
    org.trialEndsAt = overrides?.trialEndsAt || undefined;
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
    company.id = `comp-${this.idCounter++}` as any;
    company.organizationId = organizationId as any;
    company.name = overrides?.name || `Test Company ${company.id}`;
    company.code = overrides?.code || `TC${company.id}`;
    company.timezone = overrides?.timezone || 'America/New_York';
    company.currency = overrides?.currency || 'USD';
    company.logoUrl = overrides?.logoUrl || undefined;
    company.website = overrides?.website || `https://company${company.id}.com`;
    company.settings = overrides?.settings || {};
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
    user.organizationId = organizationId as any;
    user.companyId = companyId as any;
    user.password = overrides?.password || 'hashedPassword123';
    user.email = overrides?.email || `user${user.id}@test.com`;
    user.firstName = overrides?.firstName || `First${user.id}`;
    user.lastName = overrides?.lastName || `Last${user.id}`;
    user.role = role as any;
    user.isActive =
      overrides?.isActive !== undefined ? overrides.isActive : true;
    user.emailVerified =
      overrides?.emailVerified !== undefined ? overrides.emailVerified : true;
    user.lastLoginAt = overrides?.lastLoginAt || new Date();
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
    const org1Company1 = this.createCompany(org1.id as any, {
      name: 'Alpha HQ',
    });
    const org1Company2 = this.createCompany(org1.id as any, {
      name: 'Alpha Branch',
    });
    const org2Company1 = this.createCompany(org2.id as any, {
      name: 'Beta HQ',
    });
    const org2Company2 = this.createCompany(org2.id as any, {
      name: 'Beta Branch',
    });

    // Create users for each organization
    const org1Admin = this.createUser(
      org1.id as any,
      org1Company1.id as any,
      UserRole.COMPANY_ADMIN,
      {
        email: 'admin@alpha.com',
      },
    );
    const org1Manager = this.createUser(
      org1.id as any,
      org1Company1.id as any,
      UserRole.COMPANY_ADMIN,
      {
        email: 'manager@alpha.com',
      },
    );
    const org1User = this.createUser(
      org1.id as any,
      org1Company2.id as any,
      UserRole.COMPANY_USER,
      {
        email: 'user@alpha.com',
      },
    );

    const org2Admin = this.createUser(
      org2.id as any,
      org2Company1.id as any,
      UserRole.COMPANY_ADMIN,
      {
        email: 'admin@beta.com',
      },
    );
    const org2User = this.createUser(
      org2.id as any,
      org2Company2.id as any,
      UserRole.COMPANY_USER,
      {
        email: 'user@beta.com',
      },
    );

    // Create contexts
    const contexts: ITenantContext[] = [
      this.createTenantContext({
        organizationId: org1.id as any,
        companyId: org1Company1.id as any,
        userId: toUserId(org1Admin.id),
        role: UserRole.COMPANY_ADMIN,
      }),
      this.createTenantContext({
        organizationId: org2.id as any,
        companyId: org2Company1.id as any,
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
      this.createCompany(org1.id as any, { name: 'Org1 Main' }),
      this.createCompany(org1.id as any, { name: 'Org1 Branch' }),
    ];

    const org2Companies = [
      this.createCompany(org2.id as any, { name: 'Org2 Main' }),
      this.createCompany(org2.id as any, { name: 'Org2 Branch' }),
    ];

    const org1Users = [
      this.createUser(
        org1.id as any,
        org1Companies[0].id as any,
        UserRole.COMPANY_ADMIN,
      ),
      this.createUser(
        org1.id as any,
        org1Companies[0].id as any,
        UserRole.COMPANY_USER,
      ),
    ];

    const org2Users = [
      this.createUser(
        org2.id as any,
        org2Companies[0].id as any,
        UserRole.COMPANY_ADMIN,
      ),
      this.createUser(
        org2.id as any,
        org2Companies[0].id as any,
        UserRole.COMPANY_USER,
      ),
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
          organizationId: org1.id as any,
          companyId: org1Companies[0].id as any,
          userId: toUserId(org1Users[0].id),
          role: UserRole.COMPANY_ADMIN,
        }),
      },
      org2: {
        organization: org2,
        companies: org2Companies,
        users: org2Users,
        context: this.createTenantContext({
          organizationId: org2.id as any,
          companyId: org2Companies[0].id as any,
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
      role: context.role,
      permissions: [],
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 900, // 15 minutes
    };
  }
}
