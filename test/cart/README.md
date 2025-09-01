# Shopping Cart Module Tests

This directory contains comprehensive tests for the Shopping Cart module, including unit tests, integration tests, and end-to-end tests.

## Test Files

### Unit Tests
- `cart.service.spec.ts` - Comprehensive unit tests for CartService
- `cart.service.simple.spec.ts` - Simplified unit tests focusing on core functionality
- `cart-calculation.service.spec.ts` - Unit tests for cart calculation logic

### Integration Tests
- `cart-workflow.integration.spec.ts` - Tests complete cart workflows and scenarios

### E2E Tests
- `cart.e2e-spec.ts` - Full end-to-end tests with database and GraphQL
- `cart-graphql.e2e-spec.ts` - GraphQL-specific E2E tests

## Running Tests

### Run All Cart Tests
```bash
# Unit tests
npm test src/modules/cart

# Integration tests
npm test test/cart/cart-workflow.integration.spec.ts

# E2E tests
npm run test:e2e -- test/cart
```

### Run Specific Test Files
```bash
# Run cart service unit tests
npm test src/modules/cart/services/cart.service.spec.ts

# Run cart calculation tests
npm test src/modules/cart/services/cart-calculation.service.spec.ts

# Run workflow integration tests
npm test test/cart/cart-workflow.integration.spec.ts

# Run E2E tests
npm run test:e2e -- test/cart/cart.e2e-spec.ts
npm run test:e2e -- test/cart/cart-graphql.e2e-spec.ts
```

### Run Tests with Coverage
```bash
# Unit tests with coverage
npm run test:cov src/modules/cart

# E2E tests with coverage
npm run test:e2e -- --coverage test/cart
```

## Test Coverage

The test suite covers:

### Unit Test Coverage
- Cart service operations (create, add, update, remove, clear)
- Cart calculation logic (totals, taxes, shipping, discounts)
- Session management for guest carts
- Inventory validation
- Transaction handling
- Concurrent operations and locking

### Integration Test Coverage
- Complete cart lifecycle from creation to checkout
- Guest cart workflow and merging
- Concurrent operations on same cart
- Cart expiry handling
- Error scenarios and edge cases
- Cart total calculations

### E2E Test Coverage
- GraphQL mutations for cart operations
- GraphQL queries for cart retrieval
- Authentication and authorization
- Session-based guest carts
- Cart merging on authentication
- Error handling and validation
- Performance under concurrent load

## Test Data Factory

The `CartTestFactory` (located in `/test/factories/cart-test.factory.ts`) provides utilities for:
- Generating mock cart and cart item data
- Creating carts in various states (active, abandoned, expired)
- Creating guest and user carts for testing merge scenarios
- Adding items to existing carts
- Calculating cart totals
- Assertion helpers for testing

## Prerequisites for E2E Tests

Before running E2E tests, ensure:

1. **Database Setup**
   - PostgreSQL is running
   - Test database exists
   - Connection details in `.env.test`

2. **Redis Setup**
   - Redis server is running
   - Connection configured in `.env.test`

3. **Environment Variables**
   Create `.env.test` file:
   ```env
   DATABASE_HOST=localhost
   DATABASE_PORT=5432
   DATABASE_USER=test
   DATABASE_PASSWORD=test
   DATABASE_NAME=nebula_test
   
   REDIS_URL=redis://localhost:6379
   
   JWT_SECRET=test-secret
   ```

## Test Structure

### Unit Tests
- Mock all external dependencies
- Test individual methods in isolation
- Focus on business logic validation
- Use test factories for consistent test data

### Integration Tests
- Use real database connections
- Test complete workflows
- Validate data persistence
- Test service interactions

### E2E Tests
- Test through GraphQL API
- Include authentication flows
- Validate complete user journeys
- Test error responses

## Common Test Patterns

### Creating Test Cart
```typescript
const cart = await cartTestFactory.createCart({
  organizationId: testOrganization.id,
  companyId: testCompany.id,
  customerId: testUser.id,
  itemCount: 3,
});
```

### Testing Cart Operations
```typescript
// Add item
const result = await cartService.addToCart({
  cartId: cart.id,
  productId: product.id,
  quantity: 2,
});

expect(result.success).toBe(true);
expect(result.data.items).toHaveLength(1);
```

### Testing GraphQL Mutations
```typescript
const response = await request(app.getHttpServer())
  .post('/graphql')
  .set('Authorization', `Bearer ${authToken}`)
  .send({
    query: ADD_TO_CART_MUTATION,
    variables: {
      input: {
        cartId: cart.id,
        productId: product.id,
        quantity: 2,
      },
    },
  })
  .expect(200);
```

## Debugging Tests

### Run Tests in Watch Mode
```bash
npm run test:watch src/modules/cart
```

### Run Tests with Debugging
```bash
npm run test:debug src/modules/cart/services/cart.service.spec.ts
```

### View Test Logs
Tests use the NestJS Logger. Set log level in test environment:
```typescript
Logger.setLogLevels(['error', 'warn', 'log', 'debug', 'verbose']);
```

## Known Issues

1. **Faker Library**: Using @faker-js/faker v8 for CommonJS compatibility
2. **Transaction Mocking**: Complex transaction scenarios require careful mock setup
3. **Concurrent Tests**: Some E2E tests may conflict if run in parallel

## Contributing

When adding new tests:
1. Follow existing test patterns
2. Use the CartTestFactory for consistent test data
3. Clean up test data in afterAll/afterEach hooks
4. Document any special test setup requirements
5. Ensure tests are deterministic and don't depend on execution order