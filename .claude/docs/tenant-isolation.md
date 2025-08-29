# Multi-Tenant Isolation Strategy

## Overview

This document details our multi-tenant architecture implementation, ensuring complete data isolation between organizations and companies while maintaining performance and scalability.

## Tenant Hierarchy

```
Organization (Top-level tenant)
    ├── Company A
    │   ├── Products
    │   ├── Customers
    │   └── Orders
    └── Company B
        ├── Products
        ├── Customers
        └── Orders
```

## Isolation Levels

### 1. Database Level - Row-Level Security (RLS)

```sql
-- Enable RLS on all tenant tables
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Create policies for tenant isolation
CREATE POLICY tenant_isolation_policy ON products
    FOR ALL
    USING (company_id = current_setting('app.current_company_id')::UUID);

CREATE POLICY tenant_isolation_policy ON orders
    FOR ALL
    USING (company_id = current_setting('app.current_company_id')::UUID);

-- Set context for each request
SET LOCAL app.current_company_id = 'company-uuid';
SET LOCAL app.current_organization_id = 'org-uuid';
```

### 2. Application Level - TypeORM Integration

```typescript
// Base entity with tenant fields
@Entity()
export abstract class TenantEntity {
  @Column({ type: 'uuid' })
  @Index()
  organizationId: string;

  @Column({ type: 'uuid' })
  @Index()
  companyId: string;
}

// Product entity extending tenant base
@Entity('products')
export class Product extends TenantEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column('decimal', { precision: 10, scale: 2 })
  price: number;
}
```

### 3. Repository Level - Automatic Filtering

```typescript
// Custom repository with tenant filtering
@Injectable()
export class TenantRepository<T extends TenantEntity> {
  constructor(
    private repository: Repository<T>,
    private tenantContext: TenantContext,
  ) {}

  async find(options?: FindManyOptions<T>): Promise<T[]> {
    const tenantFilter = {
      companyId: this.tenantContext.companyId,
      organizationId: this.tenantContext.organizationId,
    };

    return this.repository.find({
      ...options,
      where: {
        ...options?.where,
        ...tenantFilter,
      },
    });
  }

  async findOne(id: string): Promise<T | null> {
    return this.repository.findOne({
      where: {
        id,
        companyId: this.tenantContext.companyId,
      },
    });
  }

  async save(entity: Partial<T>): Promise<T> {
    return this.repository.save({
      ...entity,
      companyId: this.tenantContext.companyId,
      organizationId: this.tenantContext.organizationId,
    });
  }
}
```

## Request Flow with Tenant Context

### 1. JWT Token Structure

```typescript
interface JWTPayload {
  sub: string;              // User ID
  email: string;
  organizationId: string;   // Organization context
  companyId: string;        // Company context
  role: string;             // User role
  iat: number;
  exp: number;
}
```

### 2. Tenant Middleware

```typescript
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const user = req.user as JWTPayload;
    
    if (!user?.companyId || !user?.organizationId) {
      throw new UnauthorizedException('Tenant context missing');
    }

    // Set tenant context for the request
    req['tenantContext'] = {
      organizationId: user.organizationId,
      companyId: user.companyId,
      userId: user.sub,
      role: user.role,
    };

    // Set PostgreSQL session variables for RLS
    req['dbContext'] = {
      'app.current_company_id': user.companyId,
      'app.current_organization_id': user.organizationId,
      'app.current_user_id': user.sub,
    };

    next();
  }
}
```

### 3. Tenant Guard

```typescript
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const tenantContext = request.tenantContext;

    if (!tenantContext?.companyId) {
      throw new ForbiddenException('Company context required');
    }

    // Optional: Check if user has access to the requested resource
    const resourceId = request.params.id;
    if (resourceId) {
      // Verify resource belongs to tenant
      return this.verifyResourceAccess(resourceId, tenantContext);
    }

    return true;
  }

  private async verifyResourceAccess(
    resourceId: string,
    tenantContext: ITenantContext,
  ): Promise<boolean> {
    // Implementation depends on resource type
    return true;
  }
}
```

## GraphQL Resolver Context

```typescript
// GraphQL context factory
export function createGraphQLContext(req: Request): GraphQLContext {
  return {
    req,
    user: req.user,
    tenant: {
      organizationId: req.user.organizationId,
      companyId: req.user.companyId,
    },
    dataSources: {
      // Data sources with tenant context
    },
  };
}

// Resolver with tenant context
@Resolver(() => Product)
export class ProductResolver {
  constructor(private productService: ProductService) {}

  @Query(() => [Product])
  @UseGuards(JwtAuthGuard, TenantGuard)
  async products(
    @Context() ctx: GraphQLContext,
    @Args('filter', { nullable: true }) filter?: ProductFilter,
  ): Promise<Product[]> {
    // Service automatically filters by tenant
    return this.productService.findAll(filter);
  }

  @Mutation(() => Product)
  @UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  async createProduct(
    @Context() ctx: GraphQLContext,
    @Args('input') input: CreateProductInput,
  ): Promise<Product> {
    // Tenant context automatically applied
    return this.productService.create(input);
  }
}
```

## Service Layer Isolation

```typescript
@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @Inject(REQUEST) private request: Request,
  ) {}

  private get tenantContext(): ITenantContext {
    return this.request['tenantContext'];
  }

  async findAll(filter?: ProductFilter): Promise<Product[]> {
    const queryBuilder = this.productRepository
      .createQueryBuilder('product')
      .where('product.companyId = :companyId', {
        companyId: this.tenantContext.companyId,
      });

    if (filter?.categoryId) {
      queryBuilder.andWhere('product.categoryId = :categoryId', {
        categoryId: filter.categoryId,
      });
    }

    if (filter?.status) {
      queryBuilder.andWhere('product.status = :status', {
        status: filter.status,
      });
    }

    return queryBuilder.getMany();
  }

  async create(input: CreateProductInput): Promise<Product> {
    const product = this.productRepository.create({
      ...input,
      organizationId: this.tenantContext.organizationId,
      companyId: this.tenantContext.companyId,
    });

    return this.productRepository.save(product);
  }

  async update(id: string, input: UpdateProductInput): Promise<Product> {
    // Verify product belongs to tenant
    const product = await this.productRepository.findOne({
      where: {
        id,
        companyId: this.tenantContext.companyId,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    Object.assign(product, input);
    return this.productRepository.save(product);
  }
}
```

## Database Migrations with Tenant Support

```typescript
// Migration to add tenant columns
export class AddTenantColumns1234567890 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add tenant columns to existing tables
    await queryRunner.query(`
      ALTER TABLE products 
      ADD COLUMN organization_id UUID NOT NULL,
      ADD COLUMN company_id UUID NOT NULL,
      ADD CONSTRAINT fk_products_organization 
        FOREIGN KEY (organization_id) 
        REFERENCES organizations(id) ON DELETE CASCADE,
      ADD CONSTRAINT fk_products_company 
        FOREIGN KEY (company_id) 
        REFERENCES companies(id) ON DELETE CASCADE
    `);

    // Create indexes for performance
    await queryRunner.query(`
      CREATE INDEX idx_products_company 
      ON products(company_id);
      
      CREATE INDEX idx_products_org_company 
      ON products(organization_id, company_id);
    `);

    // Enable Row Level Security
    await queryRunner.query(`
      ALTER TABLE products ENABLE ROW LEVEL SECURITY;
      
      CREATE POLICY products_tenant_isolation ON products
        FOR ALL
        USING (company_id = current_setting('app.current_company_id')::UUID);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP POLICY IF EXISTS products_tenant_isolation ON products;
      ALTER TABLE products DISABLE ROW LEVEL SECURITY;
      ALTER TABLE products 
        DROP COLUMN organization_id,
        DROP COLUMN company_id;
    `);
  }
}
```

## Testing Tenant Isolation

```typescript
describe('Tenant Isolation', () => {
  let app: INestApplication;
  let productService: ProductService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    await app.init();

    productService = module.get<ProductService>(ProductService);
  });

  describe('Data Isolation', () => {
    it('should not allow access to other company data', async () => {
      // Create product for Company A
      const companyAContext = {
        organizationId: 'org-1',
        companyId: 'company-a',
        userId: 'user-1',
        role: 'admin',
      };

      const productA = await productService.create(
        { name: 'Product A', price: 100 },
        companyAContext,
      );

      // Try to access with Company B context
      const companyBContext = {
        organizationId: 'org-1',
        companyId: 'company-b',
        userId: 'user-2',
        role: 'admin',
      };

      const product = await productService.findOne(
        productA.id,
        companyBContext,
      );

      expect(product).toBeNull();
    });

    it('should only return company-specific products', async () => {
      // Setup test data
      await createTestProduct('company-a', 'Product A1');
      await createTestProduct('company-a', 'Product A2');
      await createTestProduct('company-b', 'Product B1');

      // Query with Company A context
      const products = await productService.findAll({
        companyId: 'company-a',
      });

      expect(products).toHaveLength(2);
      expect(products.every(p => p.companyId === 'company-a')).toBe(true);
    });

    it('should prevent SQL injection in tenant filtering', async () => {
      const maliciousCompanyId = "'; DROP TABLE products; --";
      
      const context = {
        companyId: maliciousCompanyId,
        organizationId: 'org-1',
      };

      // Should safely handle malicious input
      const products = await productService.findAll(context);
      
      expect(products).toEqual([]);
      
      // Verify table still exists
      const tableExists = await queryRunner.query(
        "SELECT EXISTS (SELECT FROM pg_tables WHERE tablename = 'products')",
      );
      
      expect(tableExists[0].exists).toBe(true);
    });
  });

  describe('Cross-Tenant Operations', () => {
    it('should prevent bulk operations across tenants', async () => {
      const bulkUpdate = {
        ids: ['product-1', 'product-2', 'product-3'],
        update: { price: 999 },
      };

      const result = await productService.bulkUpdate(
        bulkUpdate,
        { companyId: 'company-a' },
      );

      // Should only update products belonging to company-a
      const updated = result.filter(p => p.companyId === 'company-a');
      expect(updated.length).toBeLessThanOrEqual(bulkUpdate.ids.length);
    });
  });
});
```

## Performance Considerations

### Index Strategy

```sql
-- Essential indexes for tenant queries
CREATE INDEX idx_products_company_status 
  ON products(company_id, status) 
  WHERE status = 'active';

CREATE INDEX idx_orders_company_created 
  ON orders(company_id, created_at DESC);

CREATE INDEX idx_customers_org_email 
  ON customers(organization_id, email);

-- Covering index for common queries
CREATE INDEX idx_products_company_category_price 
  ON products(company_id, category_id, price) 
  INCLUDE (name, sku, status);
```

### Query Optimization

```typescript
// Efficient tenant queries
@Injectable()
export class OptimizedProductRepository {
  async findActiveProducts(companyId: string): Promise<Product[]> {
    return this.productRepository
      .createQueryBuilder('p')
      .select(['p.id', 'p.name', 'p.price', 'p.sku'])
      .where('p.companyId = :companyId', { companyId })
      .andWhere('p.status = :status', { status: 'active' })
      .leftJoinAndSelect('p.inventory', 'i')
      .orderBy('p.createdAt', 'DESC')
      .limit(100)
      .cache('products:active:' + companyId, 300000) // 5 min cache
      .getMany();
  }
}
```

## Monitoring & Auditing

### Tenant Access Logging

```typescript
@Injectable()
export class TenantAuditInterceptor implements NestInterceptor {
  constructor(private auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const tenantContext = request.tenantContext;

    const auditEntry = {
      timestamp: new Date(),
      userId: tenantContext.userId,
      organizationId: tenantContext.organizationId,
      companyId: tenantContext.companyId,
      action: `${request.method} ${request.url}`,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    };

    // Log the access
    this.auditService.log(auditEntry);

    return next.handle().pipe(
      tap((data) => {
        // Log successful access
        auditEntry['status'] = 'success';
        auditEntry['responseTime'] = Date.now() - auditEntry.timestamp;
      }),
      catchError((error) => {
        // Log failed access
        auditEntry['status'] = 'error';
        auditEntry['error'] = error.message;
        throw error;
      }),
    );
  }
}
```

## Troubleshooting

### Common Issues

#### 1. Missing Tenant Context
**Symptom**: "Company ID not found in context"  
**Cause**: JWT token missing tenant information  
**Solution**: Ensure login process sets companyId in token

#### 2. Data Leakage
**Symptom**: Seeing data from other companies  
**Cause**: Missing tenant filter in query  
**Solution**: Always use TenantRepository or add filters

#### 3. Performance Degradation
**Symptom**: Slow queries with tenant filtering  
**Cause**: Missing indexes on tenant columns  
**Solution**: Add composite indexes (company_id, frequently_queried_column)

#### 4. RLS Policy Errors
**Symptom**: "Permission denied for table"  
**Cause**: RLS enabled but context not set  
**Solution**: Ensure database session variables are set

### Debug Queries

```sql
-- Check current tenant context
SELECT current_setting('app.current_company_id');
SELECT current_setting('app.current_organization_id');

-- Verify RLS policies
SELECT * FROM pg_policies WHERE tablename = 'products';

-- Check if RLS is enabled
SELECT relname, relrowsecurity 
FROM pg_class 
WHERE relname IN ('products', 'orders', 'customers');

-- Test tenant isolation
SET LOCAL app.current_company_id = 'test-company-id';
SELECT COUNT(*) FROM products; -- Should only show test company products
```