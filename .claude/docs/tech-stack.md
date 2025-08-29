# Tech Stack Documentation

## Overview

**Nebula API** is a multi-tenant B2C e-commerce SaaS platform built with NestJS and GraphQL, designed to enable organizations to manage multiple companies with their own product catalogs, customers, and orders. The platform emphasizes scalability, security, and tenant isolation.

- **Framework**: NestJS 11.0.1 with GraphQL
- **Language**: TypeScript 5.7.3 with strict mode
- **Runtime**: Node.js 20.x LTS
- **Architecture**: Multi-tenant with row-level isolation
- **API**: GraphQL with Apollo Server

## Programming Language & Runtime

### TypeScript Configuration

- **Version**: TypeScript 5.7.3
- **Target**: ES2022
- **Module System**: Node16 with module resolution
- **Strict Mode**: Enabled with all strict checks
- **Decorators**: Enabled with metadata emission
- **Path Aliases**: Configured for clean imports

### Node.js Runtime

- **Version**: Node.js 20.x LTS (recommended)
- **Package Manager**: npm with package-lock.json
- **Environment**: Development, staging, and production configs

## Backend Framework

### NestJS Core

- **@nestjs/common**: 11.0.1 - Core decorators and utilities
- **@nestjs/core**: 11.0.1 - Core framework
- **@nestjs/platform-express**: 11.0.1 - Express.js adapter
- **@nestjs/config**: 4.0.2 - Configuration module
- **@nestjs/graphql**: GraphQL module with Apollo Server
- **@apollo/server**: GraphQL server implementation

### Dependency Injection

- **reflect-metadata**: 0.2.2 - Metadata reflection API
- **rxjs**: 7.8.1 - Reactive programming support

### Module Architecture

```
src/
  app.module.ts          # Root module
  main.ts               # Application bootstrap
  modules/              # Feature modules
    auth/              # JWT authentication & authorization
    tenant/            # Organization & company management
    products/          # Product catalog & variants
    customers/         # Customer accounts & profiles
    cart/              # Shopping cart management
    orders/            # Order processing & fulfillment
    inventory/         # Real-time inventory tracking
    payments/          # Stripe payment integration
    notifications/     # Email & SMS notifications
    reporting/         # Analytics & reports
  common/               # Shared utilities
    decorators/        # Custom decorators (TenantContext, etc.)
    filters/           # Exception filters
    guards/            # Auth & tenant guards
    interceptors/      # Logging & transformation
    pipes/             # Validation pipes
```

## API Design

### GraphQL Architecture

- **Single Endpoint**: `/graphql`
- **Schema-First**: Strongly typed schema definition
- **Real-time**: Subscriptions for live updates
- **Batching**: DataLoader for N+1 query prevention
- **Multi-tenant Context**: Automatic tenant filtering

### Request/Response

- **Content Type**: JSON (application/json)
- **Validation**: Class-validator with DTOs
- **Serialization**: Class-transformer for response mapping
- **Pagination**: Offset and cursor-based pagination support
- **Filtering**: Query parameter-based filtering

### API Documentation

- **OpenAPI/Swagger**: Auto-generated API documentation (planned)
- **API Testing**: Built-in Swagger UI for testing
- **Schema Generation**: Automatic from DTOs

## Database & ORM

### Database System

- **Primary**: PostgreSQL 15+ with row-level security
- **Caching**: Redis 7 for session and cache management
- **Search**: PostgreSQL full-text search (Phase 1), ElasticSearch (Phase 3)
- **File Storage**: AWS S3 for images and documents

### ORM & Database Access

- **TypeORM**: Primary ORM with multi-tenant support
- **Migrations**: Automated schema migrations
- **Row-Level Security**: PostgreSQL RLS for tenant isolation
- **Connection Pooling**: PgBouncer for connection management

### Core Data Models

- **Organizations**: Top-level tenant with subscription
- **Companies**: Business entities within organizations
- **Users**: System users with role-based access
- **Customers**: B2C customers shopping at companies
- **Products**: Multi-variant products with inventory
- **Orders**: Multi-status order workflow
- **Cart**: Session and persistent shopping carts
- **Transactions**: Payment and refund records

## Authentication & Security

### Authentication & Authorization

- **JWT**: RS256 signed tokens (15min access, 7d refresh)
- **Passport.js**: JWT strategy implementation
- **RBAC**: Role-based access (Owner, Admin, Manager, Staff)
- **Multi-tenant Context**: Automatic tenant scoping
- **Rate Limiting**: 100 req/min per user

### Security Features

- **Helmet**: Security headers (CSP, HSTS, etc.)
- **CORS**: Environment-based configuration
- **Rate Limiting**: Redis-based throttling
- **Input Validation**: class-validator with DTOs
- **SQL Injection**: Parameterized queries
- **XSS Protection**: Input sanitization
- **CSRF**: Token-based protection
- **Encryption**: bcrypt for passwords, AES for PII

## Development Tools & Workflow

### Build Tools

- **NestJS CLI**: 11.0.0 - Project scaffolding and generation
- **TypeScript Compiler**: Fast incremental builds
- **Webpack**: Module bundling (via NestJS)

### Code Quality Tools

#### Linting & Formatting

- **ESLint**: 9.18.0 - Modern flat config
- **Prettier**: 3.6.2 - Code formatting
- **typescript-eslint**: 8.20.0 - TypeScript linting

#### Git Hooks

- **Husky**: 9.1.7 - Git hooks management
- **Lint-Staged**: 16.1.5 - Pre-commit validation

### Pre-commit Workflow

```json
{
  "lint-staged": {
    "*.ts": [
      "eslint --fix",
      "prettier --write"
    ]
  }
}
```

### Testing Framework

- **Jest**: 30.0.0 - Test runner and framework
- **@nestjs/testing**: 11.0.1 - NestJS test utilities
- **Supertest**: 7.0.0 - HTTP testing
- **ts-jest**: 29.2.5 - TypeScript support

### Testing Commands

```bash
# Development
npm run start           # Start application
npm run start:dev       # Watch mode with hot reload
npm run start:debug     # Debug mode
npm run start:prod      # Production mode

# Code Quality
npm run lint           # ESLint check
npm run lint:fix       # Auto-fix linting issues
npm run format         # Prettier format
npm run format:check   # Check formatting
npm run typecheck      # TypeScript type checking

# Testing
npm run test           # Run unit tests
npm run test:watch     # Watch mode
npm run test:cov       # Coverage report
npm run test:debug     # Debug tests
npm run test:e2e       # End-to-end tests

# Build
npm run build          # Production build
```

## Environment Configuration

### Configuration Management

- **@nestjs/config**: Environment-based configuration
- **.env files**: Local environment variables
- **Config validation**: Schema validation for env vars

### Environment Variables

```env
# Application
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/nebula

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# AWS S3
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=nebula-assets

# SendGrid
SENDGRID_API_KEY=SG...
```

## Deployment & Infrastructure

### Docker Support

- **Dockerfile**: Multi-stage build for optimization
- **docker-compose.yml**: Local development environment
- **.dockerignore**: Exclude unnecessary files

### Container Configuration

```dockerfile
# Multi-stage build
FROM node:20-alpine AS builder
# Build stage

FROM node:20-alpine
# Production stage
```

### Deployment Options

- **AWS ECS/Fargate**: Container orchestration
- **Kubernetes**: Scalable deployment
- **Heroku**: Quick deployment option
- **DigitalOcean App Platform**: Managed deployment

## Monitoring & Logging

### Logging (Planned)

- **Winston**: Structured logging
- **Morgan**: HTTP request logging
- **Log Levels**: Error, warn, info, debug
- **Log Aggregation**: CloudWatch, ELK stack

### Monitoring (Planned)

- **Health Checks**: Liveness and readiness probes
- **Metrics**: Prometheus metrics
- **APM**: Application performance monitoring
- **Error Tracking**: Sentry integration

## External Integrations

### Payment Processing

- **Stripe**: Primary payment gateway
  - Payment Intents API
  - Subscription billing
  - Webhook handling
  - PCI compliance via tokenization

### Shipping & Fulfillment

- **ShipEngine**: Multi-carrier shipping (Phase 2)
- **Shipping Zones**: Region-based rates
- **Tracking**: Real-time shipment tracking

### Communication

- **SendGrid**: Transactional emails
  - Order confirmations
  - Shipping notifications
  - Password resets
  - Marketing campaigns (Phase 3)
- **Twilio**: SMS notifications (Phase 2)
- **Push Notifications**: Firebase/Expo (Mobile - Phase 3)

### Analytics & Marketing

- **Segment**: Customer data platform
- **Google Analytics**: Web analytics
- **Mixpanel**: Product analytics

## Performance Optimizations

### Caching Strategy

- **Redis**: Response caching
- **CDN**: Static asset delivery
- **Database Query Cache**: ORM-level caching
- **HTTP Cache Headers**: Browser caching

### Database Optimizations

- **Connection Pooling**: Efficient connection management
- **Indexes**: Strategic index placement
- **Query Optimization**: N+1 query prevention
- **Read Replicas**: Load distribution

### API Optimizations

- **Compression**: Gzip response compression
- **Pagination**: Efficient data loading
- **Field Selection**: GraphQL-like field filtering
- **Batch Operations**: Bulk API endpoints

## Security Considerations

### API Security

- **HTTPS Only**: TLS encryption required
- **API Versioning**: Backward compatibility
- **Request Signing**: HMAC for webhooks
- **IP Whitelisting**: Admin endpoint protection

### Data Protection

- **Encryption**: At-rest and in-transit
- **PCI Compliance**: Payment data security
- **GDPR**: Data privacy compliance
- **Audit Logging**: Security event tracking

### Authentication & Authorization

- **JWT Tokens**: Stateless authentication
- **Refresh Tokens**: Secure token rotation
- **Role-Based Access**: Granular permissions
- **Multi-Factor Auth**: Enhanced security

## Development Best Practices

### Code Organization

- **Modular Structure**: Feature-based modules
- **Dependency Injection**: Loose coupling
- **SOLID Principles**: Clean architecture
- **DRY**: Don't repeat yourself

### Testing Strategy

- **Unit Tests**: Service and utility testing
- **Integration Tests**: API endpoint testing
- **E2E Tests**: Full workflow testing
- **Test Coverage**: 80% minimum target

### Documentation

- **Code Comments**: JSDoc for complex logic
- **API Documentation**: OpenAPI/Swagger
- **README Files**: Module documentation
- **Architecture Decisions**: ADR documentation

## Future Roadmap

### Near-term Enhancements

- Database integration with TypeORM/Prisma
- JWT authentication implementation
- Swagger API documentation
- Redis caching layer
- Email service integration

### Long-term Goals

- GraphQL API support
- Microservices migration path
- Event-driven architecture
- Real-time updates with WebSockets
- Machine learning integration for recommendations