# System Architecture

## High-Level Architecture

### System Overview
```yaml
System Type: Multi-tenant B2C E-commerce SaaS
Tenant Model: Organization → Companies → Customers
Isolation: Row-level with organization_id and company_id
Revenue: SaaS subscription + Transaction fees
Scale: 100 products/company, 10 orders/day/company
```

### Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Frontend Layer                       │
├─────────────────┬────────────────┬──────────────────────────┤
│   Org1 Web App  │  Org2 Web App  │  React Native Mobile App │
│   (Next.js)     │   (Next.js)    │       (Expo)            │
└────────┬────────┴────────┬───────┴────────┬─────────────────┘
         │                 │                │
         └─────────────────┼────────────────┘
                           │
                    ┌──────▼──────┐
                    │  GraphQL API │
                    │   (NestJS)   │
                    └──────┬───────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
┌───────▼──────┐  ┌────────▼────────┐  ┌─────▼─────┐
│  PostgreSQL  │  │     Redis       │  │    S3     │
│   (Primary)  │  │    (Cache)      │  │  (Files)  │
└──────────────┘  └─────────────────┘  └───────────┘
```

## System Design

### Core Domains

```yaml
Tenant Management:
  - Organization management
  - Company management
  - Subscription billing
  - Usage tracking

Product Catalog:
  - Products & variants
  - Categories
  - Inventory management
  - Pricing

Customer Management:
  - Customer accounts
  - Authentication
  - Order history
  - Addresses

Order Processing:
  - Cart management
  - Checkout
  - Payment processing (Stripe)
  - Order fulfillment

Reporting:
  - Sales analytics
  - Inventory reports
  - Customer insights
```

### Data Flow

```
Customer Journey:
1. Customer visits company-specific frontend
2. Authenticates (JWT with org/company context)
3. Browses products (filtered by company)
4. Adds to cart (session-based)
5. Checkout via Stripe
6. Order created with inventory deduction
7. Email notification sent
8. Order fulfillment tracked
```

## Service Architecture

### Backend Services (NestJS Modules)

```
src/modules/
├── auth/               # JWT authentication, refresh tokens
├── tenant/            # Organization & company management
├── product/           # Product catalog & inventory
├── customer/          # Customer accounts & profiles
├── order/             # Order processing & fulfillment
├── payment/           # Stripe integration
├── notification/      # Email notifications (SendGrid)
└── reporting/         # Analytics & reports
```

### External Services Integration

```yaml
Payment Processing:
  Service: Stripe
  Integration: Webhook + API
  Features:
    - Payment intents
    - Subscription billing
    - Refunds
    - Webhooks for payment events

Email Service:
  Service: SendGrid
  Features:
    - Transactional emails
    - Email templates
    - Delivery tracking

File Storage:
  Service: AWS S3
  Features:
    - Product images
    - Document storage
    - CDN integration

Cache Layer:
  Service: Redis
  Features:
    - Session storage
    - API response caching
    - Rate limiting
    - Real-time inventory
```

## Request Flow Architecture

### API Request Flow

```
1. Client Request
   ↓
2. Rate Limiter (Redis)
   ↓
3. JWT Validation
   ↓
4. Tenant Context Extraction
   ↓
5. GraphQL Resolver
   ↓
6. Business Logic Layer
   ↓
7. Data Access Layer (TypeORM)
   ↓
8. PostgreSQL (with RLS)
   ↓
9. Response Transformation
   ↓
10. Client Response
```

### Multi-Tenant Request Context

```typescript
// Every request includes tenant context
interface RequestContext {
  user: {
    id: string;
    email: string;
  };
  tenant: {
    organizationId: string;
    companyId: string;
    role: 'owner' | 'admin' | 'manager' | 'staff';
  };
}
```

## Deployment Architecture

### Container Architecture

```yaml
Production:
  API Servers:
    - 3x NestJS instances (load balanced)
    - Auto-scaling based on CPU/memory
    
  Database:
    - Primary PostgreSQL instance
    - Read replica for queries
    - Automated backups
    
  Cache:
    - Redis cluster (3 nodes)
    - Persistence enabled
    
  Load Balancer:
    - AWS ALB
    - SSL termination
    - Health checks

Development:
  - Single NestJS instance
  - Local PostgreSQL
  - Local Redis
  - Docker Compose setup
```

### Infrastructure as Code

```yaml
AWS Services:
  Compute:
    - ECS Fargate for API
    - Auto-scaling groups
    
  Database:
    - RDS PostgreSQL
    - Multi-AZ deployment
    
  Storage:
    - S3 for files
    - CloudFront CDN
    
  Networking:
    - VPC with public/private subnets
    - NAT Gateway
    - Security groups
    
  Monitoring:
    - CloudWatch logs
    - CloudWatch metrics
    - X-Ray tracing
```

## Security Architecture

### Defense in Depth

```
Layer 1: Network Security
  - WAF rules
  - DDoS protection
  - VPC isolation

Layer 2: Application Security
  - JWT authentication
  - Role-based access control
  - Input validation
  - SQL injection prevention

Layer 3: Data Security
  - Encryption at rest
  - Encryption in transit
  - Row-level security
  - PII protection

Layer 4: Operational Security
  - Audit logging
  - Monitoring & alerting
  - Incident response
  - Regular security updates
```

## Monitoring & Observability

### Metrics Collection

```yaml
Application Metrics:
  - Request rate
  - Response time
  - Error rate
  - API endpoint performance

Business Metrics:
  - Orders per minute
  - Payment success rate
  - Inventory levels
  - Customer sign-ups

Infrastructure Metrics:
  - CPU utilization
  - Memory usage
  - Database connections
  - Cache hit rate
```

### Logging Strategy

```yaml
Log Levels:
  ERROR: System errors, payment failures
  WARN: Performance issues, retry attempts
  INFO: API requests, business events
  DEBUG: Detailed execution flow

Log Aggregation:
  - CloudWatch Logs
  - Structured JSON logging
  - Correlation IDs for tracing
  - 30-day retention
```

## Disaster Recovery

### Backup Strategy

```yaml
Database:
  - Automated daily backups
  - 7-day retention
  - Point-in-time recovery
  - Cross-region replication

Application:
  - Blue-green deployments
  - Rollback capability
  - Configuration backups

Files:
  - S3 versioning enabled
  - Cross-region replication
  - 90-day retention
```

### Recovery Objectives

```yaml
RTO (Recovery Time Objective): 4 hours
RPO (Recovery Point Objective): 1 hour
Uptime Target: 99.9% (8.77 hours/year downtime)
```