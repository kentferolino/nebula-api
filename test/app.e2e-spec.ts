import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DataSource } from 'typeorm';
import { getDataSourceToken } from '@nestjs/typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';

interface CacheManager {
  store?: {
    client?: {
      quit: () => Promise<void>;
    };
  };
}

describe('GraphQL API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let cacheManager: CacheManager;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Get database and cache connections for cleanup
    dataSource = app.get<DataSource>(getDataSourceToken());
    cacheManager = app.get<CacheManager>(CACHE_MANAGER);
  });

  afterAll(async () => {
    // Close cache connection
    if (cacheManager?.store?.client) {
      await cacheManager.store.client.quit();
    }

    // Close database connection
    if (dataSource && dataSource.isInitialized) {
      await dataSource.destroy();
    }

    // Close the app
    await app.close();
  });

  describe('GraphQL Endpoint', () => {
    it('should execute health query', () => {
      const query = `
        query {
          health
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(200)
        .expect((res: request.Response) => {
          const body = res.body as { data: { health: string } };
          expect(body.data).toBeDefined();
          expect(body.data.health).toBe('OK');
        });
    });

    it('should return proper GraphQL error for invalid query', () => {
      const query = `
        query {
          invalidField
        }
      `;

      return request(app.getHttpServer())
        .post('/graphql')
        .send({ query })
        .expect(400)
        .expect((res: request.Response) => {
          const body = res.body as { errors: Array<{ message: string }> };
          expect(body.errors).toBeDefined();
          expect(body.errors).toHaveLength(1);
          expect(body.errors[0].message).toContain('Cannot query field');
        });
    });
  });
});
