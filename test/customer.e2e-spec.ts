import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';

describe('Customer E2E Tests', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let customerToken: string;
  let customerId: string;
  let companyId: string;
  let organizationId: string;
  let addressId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);

    // Setup test organization and company
    const orgResult = await dataSource.query(
      `INSERT INTO organizations (name, domain) VALUES ($1, $2) RETURNING id`,
      ['Test Organization', 'test-org.com'],
    );
    organizationId = orgResult[0].id;

    const companyResult = await dataSource.query(
      `INSERT INTO companies ("organizationId", name, code) VALUES ($1, $2, $3) RETURNING id`,
      [organizationId, 'Test Company', 'TEST-COMP'],
    );
    companyId = companyResult[0].id;
  });

  afterAll(async () => {
    // Cleanup test data
    try {
      if (customerId) {
        await dataSource.query(
          'DELETE FROM customer_addresses WHERE "customerProfileId" IN (SELECT id FROM customer_profiles WHERE "userId" = $1)',
          [customerId],
        );
        await dataSource.query(
          'DELETE FROM customer_profiles WHERE "userId" = $1',
          [customerId],
        );
        await dataSource.query('DELETE FROM users WHERE id = $1', [customerId]);
      }
      await dataSource.query('DELETE FROM companies WHERE id = $1', [
        companyId,
      ]);
      await dataSource.query('DELETE FROM organizations WHERE id = $1', [
        organizationId,
      ]);
    } catch (error) {
      console.error('Cleanup error:', error);
    }

    await app.close();
  });

  describe('Customer Registration', () => {
    const registerMutation = `
      mutation RegisterCustomer($input: RegisterCustomerInput!) {
        registerCustomer(input: $input) {
          accessToken
          refreshToken
          user {
            id
            email
            firstName
            lastName
            role
          }
        }
      }
    `;

    it('should register a new customer successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: registerMutation,
          variables: {
            input: {
              email: 'customer@test.com',
              password: 'Test123!@#',
              firstName: 'John',
              lastName: 'Doe',
              phone: '+1234567890',
              marketingOptIn: true,
              preferences: {
                emailMarketing: true,
                smsMarketing: false,
                pushNotifications: false,
                currency: 'USD',
                language: 'en',
                timezone: 'America/New_York',
              },
            },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.data.registerCustomer).toBeDefined();
      expect(response.body.data.registerCustomer.accessToken).toBeDefined();
      expect(response.body.data.registerCustomer.user.email).toBe(
        'customer@test.com',
      );
      expect(response.body.data.registerCustomer.user.role).toBe('customer');

      customerToken = response.body.data.registerCustomer.accessToken;
      customerId = response.body.data.registerCustomer.user.id;
    });

    it('should reject duplicate email registration for same company', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: registerMutation,
          variables: {
            input: {
              email: 'customer@test.com',
              password: 'Test123!@#',
              firstName: 'Jane',
              lastName: 'Smith',
            },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain('already registered');
    });

    it('should reject registration without company context', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: registerMutation,
          variables: {
            input: {
              email: 'nocompany@test.com',
              password: 'Test123!@#',
              firstName: 'No',
              lastName: 'Company',
            },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe('Customer Profile Management', () => {
    const getProfileQuery = `
      query GetCustomerProfile {
        customerProfile {
          id
          phone
          marketingOptIn
          status
          preferences
          user {
            email
            firstName
            lastName
          }
          addresses {
            id
            street
            city
            isDefault
          }
        }
      }
    `;

    const updateProfileMutation = `
      mutation UpdateCustomerProfile($input: UpdateCustomerProfileInput!) {
        updateCustomerProfile(input: $input) {
          id
          phone
          marketingOptIn
        }
      }
    `;

    it('should get customer profile', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: getProfileQuery,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.customerProfile).toBeDefined();
      expect(response.body.data.customerProfile.user.email).toBe(
        'customer@test.com',
      );
      expect(response.body.data.customerProfile.phone).toBe('+1234567890');
      expect(response.body.data.customerProfile.marketingOptIn).toBe(true);
    });

    it('should update customer profile', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: updateProfileMutation,
          variables: {
            input: {
              phone: '+9876543210',
              marketingOptIn: false,
              firstName: 'Johnny',
              lastName: 'Updated',
            },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.data.updateCustomerProfile).toBeDefined();
      expect(response.body.data.updateCustomerProfile.phone).toBe(
        '+9876543210',
      );
      expect(response.body.data.updateCustomerProfile.marketingOptIn).toBe(
        false,
      );
    });

    it('should require authentication for profile access', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: getProfileQuery,
        });

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain('Unauthorized');
    });

    it('should enforce tenant isolation', async () => {
      // Create another company
      const otherCompanyResult = await dataSource.query(
        `INSERT INTO companies ("organizationId", name, code) VALUES ($1, $2, $3) RETURNING id`,
        [organizationId, 'Other Company', 'OTHER-COMP'],
      );
      const otherCompanyId = otherCompanyResult[0].id;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', otherCompanyId)
        .set('x-organization-id', organizationId)
        .send({
          query: getProfileQuery,
        });

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();

      // Cleanup
      await dataSource.query('DELETE FROM companies WHERE id = $1', [
        otherCompanyId,
      ]);
    });
  });

  describe('Customer Address Management', () => {
    const createAddressMutation = `
      mutation CreateCustomerAddress($input: CreateAddressInput!) {
        createCustomerAddress(input: $input) {
          id
          street
          city
          state
          postalCode
          country
          isDefault
          type
        }
      }
    `;

    const getAddressesQuery = `
      query GetCustomerAddresses {
        customerAddresses {
          id
          street
          city
          isDefault
          isActive
        }
      }
    `;

    const updateAddressMutation = `
      mutation UpdateCustomerAddress($input: UpdateAddressInput!) {
        updateCustomerAddress(input: $input) {
          id
          street
          city
        }
      }
    `;

    const setDefaultAddressMutation = `
      mutation SetDefaultAddress($id: ID!) {
        setDefaultAddress(id: $id) {
          id
          isDefault
        }
      }
    `;

    const deleteAddressMutation = `
      mutation DeleteCustomerAddress($id: ID!) {
        deleteCustomerAddress(id: $id)
      }
    `;

    it('should create a customer address', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: createAddressMutation,
          variables: {
            input: {
              type: 'shipping',
              label: 'Home',
              firstName: 'John',
              lastName: 'Doe',
              street: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'US',
              phone: '+1234567890',
              isDefault: true,
            },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.data.createCustomerAddress).toBeDefined();
      expect(response.body.data.createCustomerAddress.street).toBe(
        '123 Main St',
      );
      expect(response.body.data.createCustomerAddress.isDefault).toBe(true);

      addressId = response.body.data.createCustomerAddress.id;
    });

    it('should get all customer addresses', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: getAddressesQuery,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.customerAddresses).toBeDefined();
      expect(Array.isArray(response.body.data.customerAddresses)).toBe(true);
      expect(response.body.data.customerAddresses.length).toBeGreaterThan(0);
    });

    it('should create second address and manage defaults', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: createAddressMutation,
          variables: {
            input: {
              type: 'billing',
              label: 'Office',
              firstName: 'John',
              lastName: 'Doe',
              street: '456 Office Ave',
              city: 'Los Angeles',
              state: 'CA',
              postalCode: '90001',
              country: 'US',
              isDefault: false,
            },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.data.createCustomerAddress).toBeDefined();
      expect(response.body.data.createCustomerAddress.isDefault).toBe(false);

      const secondAddressId = response.body.data.createCustomerAddress.id;

      // Set second address as default
      const setDefaultResponse = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: setDefaultAddressMutation,
          variables: {
            id: secondAddressId,
          },
        });

      expect(setDefaultResponse.status).toBe(200);
      expect(setDefaultResponse.body.data.setDefaultAddress.isDefault).toBe(
        true,
      );
    });

    it('should update an address', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: updateAddressMutation,
          variables: {
            input: {
              id: addressId,
              street: '789 Updated St',
              city: 'Chicago',
            },
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.data.updateCustomerAddress).toBeDefined();
      expect(response.body.data.updateCustomerAddress.street).toBe(
        '789 Updated St',
      );
      expect(response.body.data.updateCustomerAddress.city).toBe('Chicago');
    });

    it('should not delete default address', async () => {
      // First, set the address as default
      await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: setDefaultAddressMutation,
          variables: { id: addressId },
        });

      // Try to delete default address
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: deleteAddressMutation,
          variables: { id: addressId },
        });

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain(
        'Cannot delete default address',
      );
    });

    it('should require CUSTOMER role for address operations', async () => {
      // Create an admin user for testing role enforcement
      const hashedPassword = await bcrypt.hash('Admin123!@#', 10);
      const adminResult = await dataSource.query(
        `INSERT INTO users (email, password, "firstName", "lastName", role, "organizationId", "companyId", "emailVerified", "isActive")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          'admin@test.com',
          hashedPassword,
          'Admin',
          'User',
          'organization_admin',
          organizationId,
          companyId,
          true,
          true,
        ],
      );

      // Login as admin
      const loginMutation = `
        mutation Login($input: LoginInput!) {
          login(input: $input) {
            accessToken
          }
        }
      `;

      const loginResponse = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: loginMutation,
          variables: {
            input: {
              email: 'admin@test.com',
              password: 'Admin123!@#',
            },
          },
        });

      const adminToken = loginResponse.body.data.login.accessToken;

      // Try to access customer addresses as admin
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: getAddressesQuery,
        });

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();

      // Cleanup
      await dataSource.query('DELETE FROM users WHERE id = $1', [
        adminResult[0].id,
      ]);
    });
  });

  describe('Customer Deactivation', () => {
    const deactivateMutation = `
      mutation DeactivateCustomerAccount {
        deactivateCustomerAccount
      }
    `;

    it('should deactivate customer account', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: deactivateMutation,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.deactivateCustomerAccount).toBe(true);

      // Verify account is deactivated by trying to get profile
      const profileResponse = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${customerToken}`)
        .set('x-company-id', companyId)
        .set('x-organization-id', organizationId)
        .send({
          query: `
            query {
              customerProfile {
                id
                status
              }
            }
          `,
        });

      // Should fail or return inactive status
      expect(profileResponse.body.errors).toBeDefined();
    });
  });
});
