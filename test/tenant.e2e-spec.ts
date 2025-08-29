import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DataSource } from 'typeorm';
import { getDataSourceToken } from '@nestjs/typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import * as bcrypt from 'bcrypt';

interface CacheManager {
  store?: {
    client?: {
      quit: () => Promise<void>;
    };
  };
}

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{
    message: string;
    code?: string;
    statusCode?: number;
  }>;
}

interface OrganizationData {
  createOrganization?: {
    id: string;
    slug: string;
    name: string;
    email: string;
    subscriptionPlan: string;
    subscriptionStatus: string;
    trialEndsAt?: string;
  };
  updateOrganization?: {
    id: string;
    slug: string;
    name: string;
  };
  organization?: {
    id: string;
    slug: string;
    name: string;
    email: string;
    companies?: Array<{
      id: string;
      code: string;
      name: string;
    }>;
  };
  organizations?: Array<{
    id: string;
    slug: string;
    name: string;
  }>;
  organizationStats?: {
    totalCompanies: number;
    activeCompanies: number;
    daysUntilTrialEnds?: number;
  };
  removeOrganization?: boolean;
}

interface CompanyData {
  createCompany?: {
    id: string;
    code: string;
    name: string;
    organizationId: string;
    currency: string;
    timezone: string;
    isActive: boolean;
  };
  updateCompany?: {
    id: string;
    code: string;
    name: string;
  };
  company?: {
    id: string;
    code: string;
    name: string;
    isActive: boolean;
  };
  companies?: Array<{
    id: string;
    code: string;
    name: string;
  }>;
  toggleCompanyActive?: {
    id: string;
    isActive: boolean;
  };
  removeCompany?: boolean;
  myCompanies?: Array<{
    id: string;
    code: string;
    name: string;
  }>;
}

describe('Tenant Management (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let cacheManager: CacheManager;
  let superAdminToken: string;
  let adminToken: string;
  let userToken: string;
  let testOrganizationId: string;
  let testCompanyId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get<DataSource>(getDataSourceToken());
    cacheManager = app.get<CacheManager>(CACHE_MANAGER);

    // Wait for app to initialize
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Clear test data
    try {
      await dataSource.query('DELETE FROM companies WHERE code LIKE $1', [
        'TEST%',
      ]);
      await dataSource.query('DELETE FROM organizations WHERE slug LIKE $1', [
        'test%',
      ]);
      await dataSource.query('DELETE FROM users WHERE email LIKE $1', [
        '%@tenant-test.com',
      ]);
    } catch {
      // Ignore errors if tables don't exist
    }

    // Create test users with different roles
    const hashedPassword = await bcrypt.hash('TestPassword123!', 10);

    // Create super admin
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unused-vars
    const [superAdmin] = await dataSource.query(
      `
      INSERT INTO users (email, password, "firstName", "lastName", role, "emailVerified", "isActive")
      VALUES ($1, $2, 'Super', 'Admin', 'super_admin', true, true)
      RETURNING id
    `,
      ['superadmin@tenant-test.com', hashedPassword],
    );

    // Create organization admin
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unused-vars
    const [orgAdmin] = await dataSource.query(
      `
      INSERT INTO users (email, password, "firstName", "lastName", role, "emailVerified", "isActive")
      VALUES ($1, $2, 'Org', 'Admin', 'organization_admin', true, true)
      RETURNING id
    `,
      ['admin@tenant-test.com', hashedPassword],
    );

    // Create regular user
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unused-vars
    const [regularUser] = await dataSource.query(
      `
      INSERT INTO users (email, password, "firstName", "lastName", role, "emailVerified", "isActive")
      VALUES ($1, $2, 'Regular', 'User', 'company_user', true, true)
      RETURNING id
    `,
      ['user@tenant-test.com', hashedPassword],
    );

    // Login to get tokens
    const loginMutation = `
      mutation Login($input: LoginInput!) {
        login(input: $input) {
          accessToken
        }
      }
    `;

    // Get super admin token
    const superAdminRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: loginMutation,
        variables: {
          input: {
            email: 'superadmin@tenant-test.com',
            password: 'TestPassword123!',
          },
        },
      });
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    superAdminToken = superAdminRes.body.data?.login?.accessToken;

    // Get admin token
    const adminRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: loginMutation,
        variables: {
          input: {
            email: 'admin@tenant-test.com',
            password: 'TestPassword123!',
          },
        },
      });
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    adminToken = adminRes.body.data?.login?.accessToken;

    // Get user token
    const userRes = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: loginMutation,
        variables: {
          input: {
            email: 'user@tenant-test.com',
            password: 'TestPassword123!',
          },
        },
      });
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    userToken = userRes.body.data?.login?.accessToken;
  });

  afterAll(async () => {
    // Cleanup
    try {
      await dataSource.query('DELETE FROM companies WHERE code LIKE $1', [
        'TEST%',
      ]);
      await dataSource.query('DELETE FROM organizations WHERE slug LIKE $1', [
        'test%',
      ]);
      await dataSource.query('DELETE FROM users WHERE email LIKE $1', [
        '%@tenant-test.com',
      ]);
    } catch {
      // Ignore cleanup errors
    }

    if (cacheManager?.store?.client) {
      await cacheManager.store.client.quit();
    }
    if (dataSource && dataSource.isInitialized) {
      await dataSource.destroy();
    }
    await app.close();
  });

  describe('Organization Management', () => {
    describe('Create Organization', () => {
      it('should create organization as super admin', () => {
        const mutation = `
          mutation CreateOrganization($input: CreateOrganizationInput!) {
            createOrganization(input: $input) {
              id
              slug
              name
              email
              subscriptionPlan
              subscriptionStatus
              trialEndsAt
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                slug: 'test-org-1',
                name: 'Test Organization 1',
                email: 'contact@test-org-1.com',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.data).toBeDefined();
            expect(body.data!.createOrganization).toBeDefined();
            expect(body.data!.createOrganization!.slug).toBe('test-org-1');
            expect(body.data!.createOrganization!.name).toBe(
              'Test Organization 1',
            );
            expect(body.data!.createOrganization!.subscriptionPlan).toBe(
              'FREE',
            );
            expect(body.data!.createOrganization!.subscriptionStatus).toBe(
              'TRIALING',
            );
            expect(body.data!.createOrganization!.trialEndsAt).toBeDefined();
            testOrganizationId = body.data!.createOrganization!.id;
          });
      });

      it('should fail to create organization with duplicate slug', () => {
        const mutation = `
          mutation CreateOrganization($input: CreateOrganizationInput!) {
            createOrganization(input: $input) {
              id
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                slug: 'test-org-1',
                name: 'Duplicate Organization',
                email: 'duplicate@test.com',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.errors).toBeDefined();
            expect(body.errors![0].message).toContain('already exists');
          });
      });

      it('should fail to create organization as regular user', () => {
        const mutation = `
          mutation CreateOrganization($input: CreateOrganizationInput!) {
            createOrganization(input: $input) {
              id
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${userToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                slug: 'test-org-2',
                name: 'Test Organization 2',
                email: 'contact@test-org-2.com',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.errors).toBeDefined();
            expect(body.errors![0].message).toContain('Forbidden');
          });
      });
    });

    describe('Query Organizations', () => {
      it('should get organization by id', () => {
        const query = `
          query GetOrganization($id: ID!) {
            organization(id: $id) {
              id
              slug
              name
              email
              companies {
                id
                code
                name
              }
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query,
            variables: {
              id: testOrganizationId,
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.data).toBeDefined();
            expect(body.data!.organization).toBeDefined();
            expect(body.data!.organization!.id).toBe(testOrganizationId);
            expect(body.data!.organization!.slug).toBe('test-org-1');
          });
      });

      it('should get organization by slug', () => {
        const query = `
          query GetOrganizationBySlug($slug: String!) {
            organizationBySlug(slug: $slug) {
              id
              slug
              name
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query,
            variables: {
              slug: 'test-org-1',
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<{
              organizationBySlug: OrganizationData['organization'];
            }>;
            expect(body.data).toBeDefined();
            expect(body.data!.organizationBySlug).toBeDefined();
            expect(body.data!.organizationBySlug!.slug).toBe('test-org-1');
          });
      });

      it('should list all organizations as super admin', () => {
        const query = `
          query GetOrganizations {
            organizations {
              id
              slug
              name
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({ query })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.data).toBeDefined();
            expect(body.data!.organizations).toBeDefined();
            expect(Array.isArray(body.data!.organizations)).toBe(true);
            expect(body.data!.organizations!.length).toBeGreaterThan(0);
          });
      });

      it('should get organization stats', () => {
        const query = `
          query GetOrganizationStats($id: ID!) {
            organizationStats(id: $id) {
              totalCompanies
              activeCompanies
              daysUntilTrialEnds
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query,
            variables: {
              id: testOrganizationId,
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.data).toBeDefined();
            expect(body.data!.organizationStats).toBeDefined();
            expect(body.data!.organizationStats!.totalCompanies).toBe(0);
            expect(body.data!.organizationStats!.activeCompanies).toBe(0);
            expect(
              body.data!.organizationStats!.daysUntilTrialEnds,
            ).toBeDefined();
          });
      });
    });

    describe('Update Organization', () => {
      it('should update organization as admin', () => {
        const mutation = `
          mutation UpdateOrganization($input: UpdateOrganizationInput!) {
            updateOrganization(input: $input) {
              id
              slug
              name
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                id: testOrganizationId,
                name: 'Updated Test Organization',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.data).toBeDefined();
            expect(body.data!.updateOrganization).toBeDefined();
            expect(body.data!.updateOrganization!.name).toBe(
              'Updated Test Organization',
            );
          });
      });
    });
  });

  describe('Company Management', () => {
    describe('Create Company', () => {
      it('should create company as admin', () => {
        const mutation = `
          mutation CreateCompany($input: CreateCompanyInput!) {
            createCompany(input: $input) {
              id
              code
              name
              organizationId
              currency
              timezone
              isActive
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                organizationId: testOrganizationId,
                code: 'TEST-COMP-1',
                name: 'Test Company 1',
                currency: 'USD',
                timezone: 'America/New_York',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.data).toBeDefined();
            expect(body.data!.createCompany).toBeDefined();
            expect(body.data!.createCompany!.code).toBe('TEST-COMP-1');
            expect(body.data!.createCompany!.name).toBe('Test Company 1');
            expect(body.data!.createCompany!.currency).toBe('USD');
            expect(body.data!.createCompany!.isActive).toBe(true);
            testCompanyId = body.data!.createCompany!.id;
          });
      });

      it('should fail to create company with duplicate code', () => {
        const mutation = `
          mutation CreateCompany($input: CreateCompanyInput!) {
            createCompany(input: $input) {
              id
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                organizationId: testOrganizationId,
                code: 'TEST-COMP-1',
                name: 'Duplicate Company',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.errors).toBeDefined();
            expect(body.errors![0].message).toContain('already exists');
          });
      });

      it('should fail to create company as regular user', () => {
        const mutation = `
          mutation CreateCompany($input: CreateCompanyInput!) {
            createCompany(input: $input) {
              id
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${userToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                organizationId: testOrganizationId,
                code: 'TEST-COMP-2',
                name: 'Test Company 2',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.errors).toBeDefined();
            expect(body.errors![0].message).toContain('Forbidden');
          });
      });
    });

    describe('Query Companies', () => {
      it('should get company by id', () => {
        const query = `
          query GetCompany($id: ID!) {
            company(id: $id) {
              id
              code
              name
              isActive
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query,
            variables: {
              id: testCompanyId,
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.data).toBeDefined();
            expect(body.data!.company).toBeDefined();
            expect(body.data!.company!.id).toBe(testCompanyId);
            expect(body.data!.company!.code).toBe('TEST-COMP-1');
          });
      });

      it('should list companies by organization', () => {
        const query = `
          query GetCompaniesByOrganization($organizationId: ID!) {
            companiesByOrganization(organizationId: $organizationId) {
              id
              code
              name
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query,
            variables: {
              organizationId: testOrganizationId,
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<{
              companiesByOrganization: CompanyData['companies'];
            }>;
            expect(body.data).toBeDefined();
            expect(body.data!.companiesByOrganization).toBeDefined();
            expect(Array.isArray(body.data!.companiesByOrganization)).toBe(
              true,
            );
            expect(body.data!.companiesByOrganization!.length).toBeGreaterThan(
              0,
            );
          });
      });

      it('should get my companies', () => {
        const query = `
          query GetMyCompanies {
            myCompanies {
              id
              code
              name
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ query })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.data).toBeDefined();
            expect(body.data!.myCompanies).toBeDefined();
            expect(Array.isArray(body.data!.myCompanies)).toBe(true);
          });
      });
    });

    describe('Update Company', () => {
      it('should toggle company active status', () => {
        const mutation = `
          mutation ToggleCompanyActive($id: ID!) {
            toggleCompanyActive(id: $id) {
              id
              isActive
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query: mutation,
            variables: {
              id: testCompanyId,
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.data).toBeDefined();
            expect(body.data!.toggleCompanyActive).toBeDefined();
            expect(body.data!.toggleCompanyActive!.isActive).toBe(false);
          });
      });

      it('should update company details', () => {
        const mutation = `
          mutation UpdateCompany($input: UpdateCompanyInput!) {
            updateCompany(input: $input) {
              id
              code
              name
            }
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query: mutation,
            variables: {
              input: {
                id: testCompanyId,
                name: 'Updated Test Company',
              },
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.data).toBeDefined();
            expect(body.data!.updateCompany).toBeDefined();
            expect(body.data!.updateCompany!.name).toBe('Updated Test Company');
          });
      });
    });

    describe('Delete Operations', () => {
      it('should delete company', () => {
        const mutation = `
          mutation RemoveCompany($id: ID!) {
            removeCompany(id: $id)
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            query: mutation,
            variables: {
              id: testCompanyId,
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<CompanyData>;
            expect(body.data).toBeDefined();
            expect(body.data!.removeCompany).toBe(true);
          });
      });

      it('should delete organization', () => {
        const mutation = `
          mutation RemoveOrganization($id: ID!) {
            removeOrganization(id: $id)
          }
        `;

        return request(app.getHttpServer())
          .post('/graphql')
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({
            query: mutation,
            variables: {
              id: testOrganizationId,
            },
          })
          .expect(200)
          .expect((res: request.Response) => {
            const body = res.body as GraphQLResponse<OrganizationData>;
            expect(body.data).toBeDefined();
            expect(body.data!.removeOrganization).toBe(true);
          });
      });
    });
  });
});
