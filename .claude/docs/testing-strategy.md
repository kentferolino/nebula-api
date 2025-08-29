# Testing Strategy

## Testing Philosophy

We follow a comprehensive testing strategy that ensures code quality, prevents regressions, and maintains confidence in our multi-tenant e-commerce platform. Our approach emphasizes automated testing at multiple levels with a focus on critical business flows.

## Testing Pyramid

```yaml
Distribution:
  Unit Tests: 60%
  Integration Tests: 30%
  E2E Tests: 10%

Coverage Targets:
  Overall: 80%
  Critical Paths: 95%
  New Code: 90%
```

## Unit Testing

### What to Test

```yaml
Test Focus:
  - Business logic in services
  - Data transformations
  - Utility functions
  - Validation logic
  - Error handling
  - Edge cases

Skip Testing:
  - Simple getters/setters
  - Framework code
  - Third-party libraries
  - Database queries (test in integration)
```

### Unit Test Examples

```typescript
// Product Service Tests
describe('ProductService', () => {
  let service: ProductService;
  let repository: MockRepository<Product>;

  beforeEach(() => {
    const module = Test.createTestingModule({
      providers: [
        ProductService,
        {
          provide: getRepositoryToken(Product),
          useClass: MockRepository,
        },
      ],
    }).compile();

    service = module.get<ProductService>(ProductService);
    repository = module.get<MockRepository<Product>>(
      getRepositoryToken(Product),
    );
  });

  describe('createProduct', () => {
    it('should create a product with valid data', async () => {
      const dto = {
        name: 'Test Product',
        sku: 'TEST-001',
        price: 99.99,
        companyId: 'company-uuid',
      };

      const result = await service.createProduct(dto);

      expect(result).toMatchObject({
        name: dto.name,
        sku: dto.sku,
        price: dto.price,
      });
      expect(repository.save).toHaveBeenCalledWith(
        expect.objectContaining(dto),
      );
    });

    it('should throw error for duplicate SKU', async () => {
      repository.findOne.mockResolvedValue({ sku: 'EXISTING' });

      await expect(
        service.createProduct({ sku: 'EXISTING' }),
      ).rejects.toThrow('Product with this SKU already exists');
    });

    it('should validate price is positive', async () => {
      await expect(
        service.createProduct({ price: -10 }),
      ).rejects.toThrow('Price must be positive');
    });
  });
});

// Inventory Management Tests
describe('InventoryService', () => {
  describe('reserveInventory', () => {
    it('should reserve available inventory', async () => {
      const product = {
        id: 'product-1',
        quantityAvailable: 10,
        quantityReserved: 2,
      };

      const result = await service.reserveInventory(product.id, 3);

      expect(result.quantityReserved).toBe(5);
      expect(result.quantityAvailable).toBe(10);
    });

    it('should throw error when insufficient inventory', async () => {
      const product = {
        id: 'product-1',
        quantityAvailable: 2,
        quantityReserved: 0,
      };

      await expect(
        service.reserveInventory(product.id, 5),
      ).rejects.toThrow('Insufficient inventory');
    });
  });
});
```

### Testing Utilities

```typescript
// Test Data Builders
class ProductBuilder {
  private product: Partial<Product> = {
    id: 'test-id',
    name: 'Test Product',
    sku: 'TEST-001',
    price: 99.99,
    status: 'active',
  };

  withName(name: string): this {
    this.product.name = name;
    return this;
  }

  withPrice(price: number): this {
    this.product.price = price;
    return this;
  }

  withCompany(companyId: string): this {
    this.product.companyId = companyId;
    return this;
  }

  build(): Product {
    return this.product as Product;
  }
}

// Test Fixtures
export const fixtures = {
  validProduct: () => new ProductBuilder().build(),
  
  expensiveProduct: () => 
    new ProductBuilder().withPrice(999.99).build(),
  
  companyProduct: (companyId: string) =>
    new ProductBuilder().withCompany(companyId).build(),
};
```

## Integration Testing

### Database Integration Tests

```typescript
describe('ProductRepository Integration', () => {
  let app: INestApplication;
  let repository: Repository<Product>;
  let connection: Connection;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot(testDatabaseConfig),
        TypeOrmModule.forFeature([Product]),
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();

    repository = module.get('ProductRepository');
    connection = module.get(Connection);
  });

  beforeEach(async () => {
    await connection.synchronize(true);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Multi-tenant Isolation', () => {
    it('should only return products for current company', async () => {
      // Create products for different companies
      await repository.save([
        { companyId: 'company-1', name: 'Product 1' },
        { companyId: 'company-2', name: 'Product 2' },
      ]);

      // Set tenant context
      const products = await repository.find({
        where: { companyId: 'company-1' },
      });

      expect(products).toHaveLength(1);
      expect(products[0].companyId).toBe('company-1');
    });
  });

  describe('Transactions', () => {
    it('should rollback on error', async () => {
      await expect(
        connection.transaction(async manager => {
          await manager.save(Product, { name: 'Test' });
          throw new Error('Rollback test');
        }),
      ).rejects.toThrow();

      const count = await repository.count();
      expect(count).toBe(0);
    });
  });
});
```

### API Integration Tests

```typescript
describe('GraphQL API Integration', () => {
  let app: INestApplication;
  let jwt: string;

  beforeAll(async () => {
    app = await createTestApp();
    jwt = await getAuthToken(app, {
      email: 'test@example.com',
      password: 'password',
    });
  });

  describe('Product Queries', () => {
    it('should fetch products with pagination', async () => {
      const query = `
        query GetProducts($first: Int!, $after: String) {
          products(first: $first, after: $after) {
            edges {
              node {
                id
                name
                price
              }
            }
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      `;

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${jwt}`)
        .send({
          query,
          variables: { first: 10 },
        });

      expect(response.status).toBe(200);
      expect(response.body.data.products.edges).toHaveLength(10);
      expect(response.body.data.products.pageInfo).toBeDefined();
    });

    it('should enforce tenant isolation', async () => {
      const otherCompanyJwt = await getAuthToken(app, {
        email: 'other@company.com',
        companyId: 'other-company',
      });

      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${otherCompanyJwt}`)
        .send({ query: '{ products { edges { node { id } } } }' });

      expect(response.body.data.products.edges).not.toContainEqual(
        expect.objectContaining({ companyId: 'original-company' }),
      );
    });
  });
});
```

## End-to-End Testing

### Critical User Flows

```typescript
describe('E2E: Customer Purchase Flow', () => {
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    browser = await puppeteer.launch();
  });

  afterAll(async () => {
    await browser.close();
  });

  beforeEach(async () => {
    page = await browser.newPage();
    await seedTestData();
  });

  test('Complete purchase flow', async () => {
    // 1. Visit homepage
    await page.goto('http://localhost:3000');
    
    // 2. Search for product
    await page.type('[data-testid="search-input"]', 'laptop');
    await page.click('[data-testid="search-button"]');
    
    // 3. Select product
    await page.waitForSelector('[data-testid="product-card"]');
    await page.click('[data-testid="product-card"]:first-child');
    
    // 4. Add to cart
    await page.waitForSelector('[data-testid="add-to-cart"]');
    await page.click('[data-testid="add-to-cart"]');
    
    // 5. Go to checkout
    await page.click('[data-testid="cart-icon"]');
    await page.click('[data-testid="checkout-button"]');
    
    // 6. Fill shipping info
    await page.type('[name="email"]', 'customer@test.com');
    await page.type('[name="firstName"]', 'John');
    await page.type('[name="lastName"]', 'Doe');
    await page.type('[name="address"]', '123 Main St');
    await page.type('[name="city"]', 'New York');
    await page.type('[name="postalCode"]', '10001');
    
    // 7. Payment (Stripe test mode)
    await fillStripePayment(page, {
      cardNumber: '4242424242424242',
      expiry: '12/25',
      cvc: '123',
    });
    
    // 8. Confirm order
    await page.click('[data-testid="place-order"]');
    
    // 9. Verify success
    await page.waitForSelector('[data-testid="order-success"]');
    const orderNumber = await page.$eval(
      '[data-testid="order-number"]',
      el => el.textContent,
    );
    
    expect(orderNumber).toMatch(/^ORD-\d{6}$/);
    
    // 10. Verify inventory decreased
    const product = await getProduct('laptop-001');
    expect(product.inventory).toBeLessThan(initialInventory);
  });
});
```

### Mobile App E2E Tests

```typescript
describe('Mobile App E2E', () => {
  let driver: WebDriver;

  beforeAll(async () => {
    driver = await wdio.remote({
      capabilities: {
        platformName: 'iOS',
        deviceName: 'iPhone 12',
        app: './app.ipa',
      },
    });
  });

  test('Mobile checkout flow', async () => {
    // Login
    await driver.$('~login-email').setValue('test@example.com');
    await driver.$('~login-password').setValue('password');
    await driver.$('~login-button').click();
    
    // Browse products
    await driver.$('~tab-products').click();
    await driver.$('~product-1').click();
    
    // Add to cart
    await driver.$('~add-to-cart').click();
    
    // Checkout
    await driver.$('~cart-tab').click();
    await driver.$('~checkout').click();
    
    // Complete purchase
    await completeCheckout(driver);
    
    // Verify
    const success = await driver.$('~order-success').isDisplayed();
    expect(success).toBe(true);
  });
});
```

## Performance Testing

### Load Testing Scenarios

```javascript
// k6 Load Test Script
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 200 }, // Ramp up
    { duration: '5m', target: 200 }, // Stay at 200 users
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests under 500ms
    errors: ['rate<0.01'],             // Error rate under 1%
  },
};

export default function () {
  // Browse products
  const products = http.get('http://api.example.com/graphql', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: '{ products(first: 20) { edges { node { id name price } } } }',
    }),
  });
  
  check(products, {
    'products loaded': (r) => r.status === 200,
    'response time OK': (r) => r.timings.duration < 500,
  });
  
  errorRate.add(products.status !== 200);
  
  sleep(1);
  
  // Simulate add to cart
  if (Math.random() < 0.3) {
    const addToCart = http.post('http://api.example.com/graphql', {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'mutation { addToCart(productId: "1", quantity: 1) { id } }',
      }),
    });
    
    check(addToCart, {
      'added to cart': (r) => r.status === 200,
    });
  }
  
  sleep(2);
}
```

## Security Testing

### Security Test Suite

```typescript
describe('Security Tests', () => {
  describe('SQL Injection', () => {
    test('should prevent SQL injection in search', async () => {
      const maliciousInput = "'; DROP TABLE products; --";
      
      const response = await request(app)
        .get(`/api/products/search?q=${encodeURIComponent(maliciousInput)}`)
        .expect(200);
      
      // Should return empty results, not error
      expect(response.body.products).toEqual([]);
      
      // Verify table still exists
      const products = await db.query('SELECT COUNT(*) FROM products');
      expect(products.count).toBeGreaterThan(0);
    });
  });

  describe('XSS Prevention', () => {
    test('should sanitize user input', async () => {
      const xssPayload = '<script>alert("XSS")</script>';
      
      const product = await createProduct({
        name: xssPayload,
        description: xssPayload,
      });
      
      expect(product.name).not.toContain('<script>');
      expect(product.description).not.toContain('<script>');
    });
  });

  describe('Authentication', () => {
    test('should enforce JWT expiration', async () => {
      const expiredToken = generateJWT({ exp: Date.now() - 1000 });
      
      await request(app)
        .get('/api/protected')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);
    });

    test('should prevent brute force attacks', async () => {
      for (let i = 0; i < 6; i++) {
        await request(app)
          .post('/api/login')
          .send({ email: 'test@example.com', password: 'wrong' });
      }
      
      const response = await request(app)
        .post('/api/login')
        .send({ email: 'test@example.com', password: 'correct' })
        .expect(429);
      
      expect(response.body.message).toContain('Too many attempts');
    });
  });

  describe('Multi-tenant Isolation', () => {
    test('should prevent cross-tenant data access', async () => {
      const company1Token = await getToken('company1');
      const company2ProductId = 'product-from-company2';
      
      await request(app)
        .get(`/api/products/${company2ProductId}`)
        .set('Authorization', `Bearer ${company1Token}`)
        .expect(404);
    });
  });
});
```

## Test Data Management

### Test Data Factories

```typescript
// Factory for creating test data
export class TestDataFactory {
  static async createOrganization(overrides = {}) {
    return await db.organization.create({
      name: faker.company.name(),
      slug: faker.helpers.slugify(faker.company.name()),
      email: faker.internet.email(),
      ...overrides,
    });
  }

  static async createCompany(organizationId: string, overrides = {}) {
    return await db.company.create({
      organizationId,
      name: faker.company.name(),
      code: faker.random.alphaNumeric(6).toUpperCase(),
      ...overrides,
    });
  }

  static async createProduct(companyId: string, overrides = {}) {
    return await db.product.create({
      companyId,
      name: faker.commerce.productName(),
      sku: `SKU-${faker.random.alphaNumeric(8)}`,
      price: faker.commerce.price(),
      status: 'active',
      ...overrides,
    });
  }

  static async seedTestDatabase() {
    const org = await this.createOrganization();
    const company = await this.createCompany(org.id);
    
    // Create products
    for (let i = 0; i < 20; i++) {
      await this.createProduct(company.id);
    }
    
    // Create customers
    for (let i = 0; i < 10; i++) {
      await this.createCustomer(org.id);
    }
    
    return { org, company };
  }
}
```

## CI/CD Testing Pipeline

### GitHub Actions Workflow

```yaml
name: Test Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run unit tests
        run: npm run test:unit
      
      - name: Upload coverage
        uses: codecov/codecov-action@v2
        with:
          file: ./coverage/lcov.info

  integration-tests:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run migrations
        run: npm run db:migrate:test
      
      - name: Run integration tests
        run: npm run test:integration
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost/test
          REDIS_URL: redis://localhost:6379

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build application
        run: npm run build
      
      - name: Start services
        run: docker-compose up -d
      
      - name: Wait for services
        run: npm run wait-for-services
      
      - name: Run E2E tests
        run: npm run test:e2e
      
      - name: Upload screenshots
        if: failure()
        uses: actions/upload-artifact@v2
        with:
          name: e2e-screenshots
          path: test/screenshots

  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Run security audit
        run: npm audit --audit-level=moderate
      
      - name: Run OWASP dependency check
        uses: dependency-check/Dependency-Check_Action@main
      
      - name: SonarCloud scan
        uses: SonarSource/sonarcloud-github-action@master
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}
```

## Test Reports

### Coverage Reports

```yaml
Coverage Requirements:
  Statements: 80%
  Branches: 75%
  Functions: 80%
  Lines: 80%

Critical Path Coverage:
  Authentication: 95%
  Payment Processing: 95%
  Order Creation: 95%
  Inventory Management: 90%
```

### Test Metrics Dashboard

```yaml
Metrics to Track:
  - Test execution time
  - Test failure rate
  - Code coverage trends
  - Flaky test identification
  - Performance regression
  - Security vulnerability count
```