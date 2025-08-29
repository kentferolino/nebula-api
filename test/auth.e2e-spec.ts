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

interface AuthData {
  register?: {
    accessToken: string;
    refreshToken: string;
    user: {
      id: string;
      email: string;
      firstName?: string;
      lastName?: string;
      role: string;
      emailVerified: boolean;
    };
  };
  login?: {
    accessToken: string;
    refreshToken: string;
    user: {
      id: string;
      email: string;
      role: string;
    };
  };
  refreshToken?: {
    accessToken: string;
    refreshToken: string;
    user: {
      email: string;
    };
  };
  changePassword?: boolean;
  logout?: boolean;
  revokeAllTokens?: boolean;
}

interface QueryData {
  me?: {
    id: string;
    email: string;
    role: string;
  };
}

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let cacheManager: CacheManager;
  let accessToken: string;
  let refreshToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get<DataSource>(getDataSourceToken());
    cacheManager = app.get<CacheManager>(CACHE_MANAGER);

    // Wait a moment for the app to fully initialize
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Clear and seed test data - handle constraints
    try {
      await dataSource.query('TRUNCATE TABLE refresh_tokens CASCADE');
      await dataSource.query('TRUNCATE TABLE users CASCADE');
    } catch {
      // If TRUNCATE fails, use DELETE
      await dataSource.query('DELETE FROM refresh_tokens');
      await dataSource.query('DELETE FROM users');
    }

    // Create test user - check if passwordHash column exists
    const hashedPassword = await bcrypt.hash('TestPassword123!', 10);
    const columnCheck = await dataSource.query<Array<{ column_name: string }>>(
      `
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'passwordHash'
    `,
    );

    if (columnCheck.length > 0) {
      // If passwordHash column exists, include it
      await dataSource.query(
        `
        INSERT INTO users (email, password, "passwordHash", "firstName", "lastName", role, "emailVerified", "isActive")
        VALUES 
          ('test@example.com', $1, 'dummy', 'Test', 'User', 'customer', true, true),
          ('unverified@example.com', $2, 'dummy', 'Unverified', 'User', 'customer', false, true),
          ('inactive@example.com', $3, 'dummy', 'Inactive', 'User', 'customer', true, false),
          ('admin@example.com', $4, 'dummy', 'Admin', 'User', 'organization_admin', true, true)
      `,
        [hashedPassword, hashedPassword, hashedPassword, hashedPassword],
      );
    } else {
      await dataSource.query(
        `
        INSERT INTO users (email, password, "firstName", "lastName", role, "emailVerified", "isActive")
        VALUES 
          ('test@example.com', $1, 'Test', 'User', 'customer', true, true),
          ('unverified@example.com', $2, 'Unverified', 'User', 'customer', false, true),
          ('inactive@example.com', $3, 'Inactive', 'User', 'customer', true, false),
          ('admin@example.com', $4, 'Admin', 'User', 'organization_admin', true, true)
      `,
        [hashedPassword, hashedPassword, hashedPassword, hashedPassword],
      );
    }
  });

  afterAll(async () => {
    // Cleanup - delete all test users
    await dataSource.query('DELETE FROM refresh_tokens');
    await dataSource.query(`
      DELETE FROM users WHERE email IN (
        'test@example.com', 'unverified@example.com', 'inactive@example.com',
        'admin@example.com', 'newuser@example.com', 'weakpass@example.com'
      )
    `);

    if (cacheManager?.store?.client) {
      await cacheManager.store.client.quit();
    }
    if (dataSource && dataSource.isInitialized) {
      await dataSource.destroy();
    }
    await app.close();
  });

  describe('User Registration', () => {
    beforeEach(async () => {
      // Ensure newuser doesn't exist before registration test
      await dataSource.query(
        "DELETE FROM users WHERE email = 'newuser@example.com'",
      );
    });

    it('should register a new user successfully', () => {
      const mutation = `
        mutation Register($input: RegisterInput!) {
          register(input: $input) {
            accessToken
            refreshToken
            user {
              id
              email
              firstName
              lastName
              role
              emailVerified
            }
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'newuser@example.com',
              password: 'SecurePass123!',
              firstName: 'New',
              lastName: 'User',
            },
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          // Log errors for debugging if data is null
          if (!body.data && body.errors) {
            console.error('Registration failed with errors:', body.errors);
          }
          expect(body.data).toBeDefined();
          expect(body.data!.register).toBeDefined();
          expect(body.data!.register!.accessToken).toBeDefined();
          expect(body.data!.register!.refreshToken).toBeDefined();
          expect(body.data!.register!.user.email).toBe('newuser@example.com');
          expect(body.data!.register!.user.emailVerified).toBe(false);
          expect(body.data!.register!.user.role).toBe('customer');
        });
    });

    it('should fail to register with existing email', () => {
      const mutation = `
        mutation Register($input: RegisterInput!) {
          register(input: $input) {
            accessToken
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'test@example.com',
              password: 'AnyPassword123!',
              firstName: 'Duplicate',
              lastName: 'User',
            },
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
          expect(body.errors![0].message).toContain('already exists');
        });
    });

    it('should fail with weak password', () => {
      const mutation = `
        mutation Register($input: RegisterInput!) {
          register(input: $input) {
            accessToken
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'weakpass@example.com',
              password: '123',
              firstName: 'Weak',
              lastName: 'Password',
            },
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          // Either GraphQL validation error or application error
          if (body.errors) {
            expect(body.errors).toBeDefined();
            expect(body.errors.length).toBeGreaterThan(0);
          } else if (body.data && body.data.register) {
            // If it succeeds, that's also a test failure
            throw new Error('Weak password should not be accepted');
          } else {
            throw new Error('Unexpected response format');
          }
        });
    });
  });

  describe('User Login', () => {
    it('should login successfully with valid credentials', () => {
      const mutation = `
        mutation Login($input: LoginInput!) {
          login(input: $input) {
            accessToken
            refreshToken
            user {
              id
              email
              role
            }
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'test@example.com',
              password: 'TestPassword123!',
            },
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.data).toBeDefined();
          expect(body.data!.login).toBeDefined();
          expect(body.data!.login!.accessToken).toBeDefined();
          expect(body.data!.login!.refreshToken).toBeDefined();
          expect(body.data!.login!.user.email).toBe('test@example.com');

          // Store tokens for other tests
          accessToken = body.data!.login!.accessToken;
          refreshToken = body.data!.login!.refreshToken;
        });
    });

    it('should fail with invalid password', () => {
      const mutation = `
        mutation Login($input: LoginInput!) {
          login(input: $input) {
            accessToken
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'test@example.com',
              password: 'WrongPassword',
            },
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
          expect(body.errors![0].message).toContain('Invalid credentials');
        });
    });

    it('should fail with non-existent email', () => {
      const mutation = `
        mutation Login($input: LoginInput!) {
          login(input: $input) {
            accessToken
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'nonexistent@example.com',
              password: 'AnyPassword123!',
            },
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
          expect(body.errors![0].message).toContain('Invalid credentials');
        });
    });

    it('should fail for inactive user', () => {
      const mutation = `
        mutation Login($input: LoginInput!) {
          login(input: $input) {
            accessToken
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'inactive@example.com',
              password: 'TestPassword123!',
            },
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
          expect(body.errors![0].message).toContain('deactivated');
        });
    });
  });

  describe('Protected Routes', () => {
    it('should access protected route with valid token', () => {
      const query = `
        query Me {
          me {
            id
            email
            role
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ query })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<QueryData>;
          expect(body.data).toBeDefined();
          expect(body.data!.me).toBeDefined();
          expect(body.data!.me!.email).toBe('test@example.com');
        });
    });

    it('should fail to access protected route without token', () => {
      const query = `
        query Me {
          me {
            id
            email
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
          expect(body.errors![0].message).toContain('Unauthorized');
        });
    });

    it('should fail with invalid token', () => {
      const query = `
        query Me {
          me {
            id
            email
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', 'Bearer invalid-token')
        .send({ query })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
          expect(body.errors![0].message).toContain('Unauthorized');
        });
    });
  });

  describe('Token Refresh', () => {
    it('should refresh token successfully', async () => {
      // Get a fresh token first
      const loginMutation = `
        mutation Login($input: LoginInput!) {
          login(input: $input) {
            accessToken
            refreshToken
          }
        }
      `;

      const loginRes = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: loginMutation,
          variables: {
            input: {
              email: 'test@example.com',
              password: 'TestPassword123!',
            },
          },
        });

      const loginBody = loginRes.body as GraphQLResponse<AuthData>;
      const freshRefreshToken = loginBody.data?.login?.refreshToken;
      if (!freshRefreshToken) {
        console.error(
          'Login response:',
          JSON.stringify(loginRes.body, null, 2),
        );
        throw new Error('Failed to get fresh refresh token for test');
      }
      const mutation = `
        mutation RefreshToken($refreshToken: String!) {
          refreshToken(refreshToken: $refreshToken) {
            accessToken
            refreshToken
            user {
              email
            }
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            refreshToken: freshRefreshToken,
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          // Log errors for debugging if data is null
          if (!body.data && body.errors) {
            console.error('Refresh token failed with errors:', body.errors);
          }
          expect(body.data).toBeDefined();
          expect(body.data!.refreshToken).toBeDefined();
          expect(body.data!.refreshToken!.accessToken).toBeDefined();
          expect(body.data!.refreshToken!.refreshToken).toBeDefined();
          expect(body.data!.refreshToken!.user.email).toBe('test@example.com');

          // Update tokens
          accessToken = body.data!.refreshToken!.accessToken;
          refreshToken = body.data!.refreshToken!.refreshToken;
        });
    });

    it('should fail with invalid refresh token', () => {
      const mutation = `
        mutation RefreshToken($refreshToken: String!) {
          refreshToken(refreshToken: $refreshToken) {
            accessToken
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            refreshToken: 'invalid-refresh-token',
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
        });
    });
  });

  describe('Password Change', () => {
    it('should change password successfully', () => {
      const mutation = `
        mutation ChangePassword($currentPassword: String!, $newPassword: String!) {
          changePassword(currentPassword: $currentPassword, newPassword: $newPassword)
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          query: mutation,
          variables: {
            currentPassword: 'TestPassword123!',
            newPassword: 'NewPassword123!',
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.data).toBeDefined();
          expect(body.data!.changePassword).toBe(true);
        });
    });

    it('should fail with incorrect current password', () => {
      const mutation = `
        mutation ChangePassword($currentPassword: String!, $newPassword: String!) {
          changePassword(currentPassword: $currentPassword, newPassword: $newPassword)
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          query: mutation,
          variables: {
            currentPassword: 'WrongCurrentPassword',
            newPassword: 'NewPassword123!',
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
          expect(body.errors![0].message).toContain('incorrect');
        });
    });
  });

  describe('Logout', () => {
    it('should logout successfully', () => {
      const mutation = `
        mutation Logout($refreshToken: String!) {
          logout(refreshToken: $refreshToken)
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          query: mutation,
          variables: {
            refreshToken: refreshToken,
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.data).toBeDefined();
          expect(body.data!.logout).toBe(true);
        });
    });

    it('should fail to use revoked refresh token', () => {
      const mutation = `
        mutation RefreshToken($refreshToken: String!) {
          refreshToken(refreshToken: $refreshToken) {
            accessToken
          }
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            refreshToken: refreshToken,
          },
        })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.errors).toBeDefined();
        });
    });
  });

  describe('Role-Based Access', () => {
    let adminToken: string;

    beforeAll(async () => {
      // Login as admin
      const mutation = `
        mutation Login($input: LoginInput!) {
          login(input: $input) {
            accessToken
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: mutation,
          variables: {
            input: {
              email: 'admin@example.com',
              password: 'TestPassword123!',
            },
          },
        });

      const responseBody = response.body as GraphQLResponse<AuthData>;
      adminToken = responseBody.data?.login?.accessToken || '';
    });

    it('should allow admin to revoke all tokens', () => {
      const mutation = `
        mutation RevokeAllTokens {
          revokeAllTokens
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ query: mutation })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as GraphQLResponse<AuthData>;
          expect(body.data).toBeDefined();
          expect(body.data!.revokeAllTokens).toBe(true);
        });
    });
  });
});
