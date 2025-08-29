# Quick Reference Guide

## Key Architectural Decisions

### 1. Multi-Tenancy Strategy
**Decision**: Row-level isolation with organization_id and company_id  
**Rationale**: Simpler than separate databases, easier to maintain  
**Implementation**: Every table has tenant columns, RLS policies in PostgreSQL

### 2. API Technology
**Decision**: GraphQL over REST  
**Rationale**: Better for complex queries, real-time updates, mobile optimization  
**Implementation**: Apollo Server with NestJS integration

### 3. Authentication
**Decision**: JWT with short-lived access tokens (15 min)  
**Rationale**: Stateless, scalable, secure with refresh token rotation  
**Implementation**: RS256 signing, refresh tokens in httpOnly cookies

### 4. Payment Processing
**Decision**: Stripe-only, no card storage  
**Rationale**: PCI compliance, reduced liability, better UX  
**Implementation**: Payment Intents API, webhook handling

### 5. Database Choice
**Decision**: PostgreSQL as single source of truth  
**Rationale**: ACID compliance, row-level security, JSON support  
**Implementation**: TypeORM with migrations, connection pooling

## Code Patterns & Conventions

### Naming Conventions

```typescript
// Files
product.entity.ts          // Entities
create-product.dto.ts      // DTOs
products.service.ts        // Services
products.resolver.ts       // GraphQL resolvers
products.module.ts         // Modules

// Variables & Functions
const userId: string;                      // camelCase
function calculateTotal(): number;        // camelCase
class ProductService;                     // PascalCase
enum OrderStatus { PENDING, COMPLETED }   // PascalCase, UPPER_CASE values
interface IProduct;                       // PascalCase with I prefix
```

### Module Structure Pattern

```typescript
// Every feature module follows this structure
@Module({
  imports: [
    TypeOrmModule.forFeature([Product, ProductVariant]),
    CommonModule,
  ],
  providers: [
    ProductsService,
    ProductsResolver,
    ProductsRepository,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
```

### Service Pattern

```typescript
@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    private tenantContext: TenantContext,
  ) {}

  async findAll(filter: ProductFilter): Promise<Product[]> {
    return this.productRepository.find({
      where: {
        companyId: this.tenantContext.companyId,
        ...filter,
      },
    });
  }
}
```

### DTO Validation Pattern

```typescript
export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsNumber()
  @Min(0)
  @Max(999999.99)
  price: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;
}
```

### GraphQL Resolver Pattern

```typescript
@Resolver(() => Product)
export class ProductsResolver {
  constructor(private productsService: ProductsService) {}

  @Query(() => [Product])
  @UseGuards(JwtAuthGuard, TenantGuard)
  async products(
    @Args('filter', { nullable: true }) filter: ProductFilter,
    @Context() ctx: GraphQLContext,
  ): Promise<Product[]> {
    return this.productsService.findAll(filter);
  }

  @Mutation(() => Product)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  async createProduct(
    @Args('input') input: CreateProductInput,
    @Context() ctx: GraphQLContext,
  ): Promise<Product> {
    return this.productsService.create(input);
  }
}
```

### Error Handling Pattern

```typescript
// Custom exception
export class InsufficientInventoryException extends HttpException {
  constructor(productId: string, requested: number, available: number) {
    super(
      {
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'INSUFFICIENT_INVENTORY',
        message: `Insufficient inventory for product ${productId}`,
        details: { productId, requested, available },
      },
      HttpStatus.BAD_REQUEST,
    );
  }
}

// Usage in service
async reserveInventory(productId: string, quantity: number) {
  const inventory = await this.getInventory(productId);
  
  if (inventory.available < quantity) {
    throw new InsufficientInventoryException(
      productId,
      quantity,
      inventory.available,
    );
  }
  
  // Reserve logic...
}
```

### Multi-Tenant Context Pattern

```typescript
// Tenant decorator
export const TenantContext = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return {
      organizationId: request.user.organizationId,
      companyId: request.user.companyId,
      userId: request.user.id,
      role: request.user.role,
    };
  },
);

// Usage in controller
@Get()
async findAll(@TenantContext() tenant: ITenantContext) {
  return this.service.findByCompany(tenant.companyId);
}
```

### Testing Pattern

```typescript
describe('ProductsService', () => {
  let service: ProductsService;
  let repository: MockType<Repository<Product>>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getRepositoryToken(Product),
          useFactory: repositoryMockFactory,
        },
      ],
    }).compile();

    service = module.get(ProductsService);
    repository = module.get(getRepositoryToken(Product));
  });

  describe('create', () => {
    it('should create a product', async () => {
      const dto = { name: 'Test', price: 99.99 };
      repository.save.mockReturnValue(dto);
      
      const result = await service.create(dto);
      
      expect(result).toEqual(dto);
      expect(repository.save).toHaveBeenCalledWith(dto);
    });
  });
});
```

## Common Commands

### Development

```bash
# Start development
npm run start:dev

# Run tests
npm test
npm run test:watch
npm run test:cov

# Linting & formatting
npm run lint
npm run format

# Type checking
npm run typecheck
```

### Database

```bash
# Create migration
npm run migration:generate -- -n MigrationName

# Run migrations
npm run migration:run

# Revert migration
npm run migration:revert

# Seed database
npm run seed
```

### Docker

```bash
# Start all services
docker-compose up

# Rebuild containers
docker-compose up --build

# Stop services
docker-compose down

# View logs
docker-compose logs -f api
```

### Production

```bash
# Build for production
npm run build

# Start production
npm run start:prod

# Run migrations in production
NODE_ENV=production npm run migration:run
```

## Environment Configuration

### Required Environment Variables

```env
# Minimum required for development
NODE_ENV=development
DATABASE_URL=postgresql://localhost:5432/nebula
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-secret-change-in-prod

# Required for production
NODE_ENV=production
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=<strong-secret>
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=...
SENDGRID_API_KEY=...
```

## API Endpoints

### GraphQL

```graphql
# Main endpoint
POST /graphql

# GraphQL Playground (dev only)
GET /graphql
```

### REST (Health & Webhooks)

```http
# Health check
GET /health

# Stripe webhooks
POST /webhooks/stripe

# File upload
POST /upload/image
```

## Database Queries

### Common Query Patterns

```sql
-- Get products for a company
SELECT * FROM products 
WHERE company_id = $1 
  AND status = 'active'
ORDER BY created_at DESC;

-- Check inventory availability
SELECT 
  p.id,
  p.name,
  i.quantity_available - i.quantity_reserved as available
FROM products p
JOIN inventory_items i ON p.id = i.product_id
WHERE p.company_id = $1
  AND i.quantity_available - i.quantity_reserved > 0;

-- Get order with items
SELECT 
  o.*,
  json_agg(oi.*) as items
FROM orders o
LEFT JOIN order_items oi ON o.id = oi.order_id
WHERE o.company_id = $1
  AND o.id = $2
GROUP BY o.id;
```

## Troubleshooting

### Common Issues

#### 1. Tenant Context Missing
**Error**: "Company ID not found in context"  
**Solution**: Ensure JWT token includes companyId, check TenantGuard

#### 2. Database Connection Issues
**Error**: "ECONNREFUSED"  
**Solution**: Check DATABASE_URL, ensure PostgreSQL is running

#### 3. Redis Connection Failed
**Error**: "Redis connection refused"  
**Solution**: Start Redis service, check REDIS_URL

#### 4. JWT Token Expired
**Error**: "TokenExpiredError"  
**Solution**: Refresh token or re-authenticate

#### 5. Stripe Webhook Signature Invalid
**Error**: "Webhook signature verification failed"  
**Solution**: Update STRIPE_WEBHOOK_SECRET from Stripe dashboard

### Debug Commands

```bash
# Check database connection
npm run db:test

# View current migrations
npm run migration:show

# Debug Node process
node --inspect dist/main.js

# Check Redis connection
redis-cli ping

# Test Stripe webhook locally
stripe listen --forward-to localhost:3000/webhooks/stripe
```

## Performance Tips

### Query Optimization
- Always include indexes on foreign keys
- Use covering indexes for common queries
- Avoid N+1 queries with DataLoader
- Use pagination for large datasets

### Caching Strategy
- Cache product listings (5 min)
- Cache user sessions (15 min)
- Cache static configurations (1 hour)
- Invalidate on updates

### Database Best Practices
- Use connection pooling
- Set appropriate pool size (10-20)
- Use read replicas for queries
- Archive old data regularly

## Security Checklist

### Every Release
- [ ] No secrets in code
- [ ] Dependencies updated
- [ ] Security headers configured
- [ ] Input validation on all endpoints
- [ ] Rate limiting enabled
- [ ] SQL injection prevention verified
- [ ] XSS protection active
- [ ] CSRF tokens implemented

### Production Deployment
- [ ] HTTPS only
- [ ] Secure cookies (httpOnly, sameSite)
- [ ] Environment variables secured
- [ ] Database backups configured
- [ ] Monitoring enabled
- [ ] Error tracking active
- [ ] Audit logging enabled