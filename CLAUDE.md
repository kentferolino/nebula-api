# Nebula API - Multi-Tenant E-Commerce Platform

## IMPORTANT: Development Rules

### Git Commit Policy
**NEVER commit changes without explicit user permission.** This includes:
- No `git commit` commands
- No `git add` followed by `git commit`
- No automatic commits after making changes
- Only suggest commit messages when asked
- The user will handle all commits manually

When changes are ready to commit:
1. Inform the user that changes are ready
2. Suggest a commit message if requested
3. Let the user execute the commit

## Project Overview

**Nebula API** is a multi-tenant B2C e-commerce SaaS platform built with NestJS and GraphQL. It enables organizations to manage multiple companies, each with their own product catalog, customers, and orders.

### Business Model
- **Type**: Multi-tenant B2C E-commerce SaaS
- **Tenant Structure**: Organization → Companies → Customers
- **Revenue Model**: SaaS subscription + Transaction fees
- **Scale**: 100 products/company, 10 orders/day/company

### Key Features
- Multi-tenant architecture with row-level isolation
- Organization and company management
- Product catalog with inventory tracking
- Customer management and authentication
- Order processing with Stripe integration
- Real-time inventory management
- Comprehensive reporting and analytics

## Quick Start

```bash
# Install dependencies
npm install

# Setup environment variables
cp .env.example .env

# Run database migrations
npm run db:migrate

# Start development server
npm run dev

# Run tests
npm test

# Run linting
npm run lint

# Type checking
npm run typecheck
```

## Documentation Structure

### Core Documentation
- [System Architecture](.claude/docs/system-architecture.md) - High-level architecture and component design
- [Database Schema](.claude/docs/database-schema.md) - Complete database design and relationships
- [API Specification](.claude/docs/api-specification.md) - GraphQL schema and REST endpoints
- [Tech Stack](.claude/docs/tech-stack.md) - Technology choices and rationale

### Development Guides
- [Development Roadmap](.claude/docs/development-roadmap.md) - Phased implementation plan
- [Testing Strategy](.claude/docs/testing-strategy.md) - Testing approach and coverage targets
- [Security & Compliance](.claude/docs/security-compliance.md) - Security measures and compliance
- [Scaling Strategy](.claude/docs/scaling-strategy.md) - Infrastructure scaling plans

### Reference
- [Quick Reference](.claude/docs/quick-reference.md) - Key decisions and patterns
- [Tenant Isolation](.claude/docs/tenant-isolation.md) - Multi-tenancy implementation
- [Project Status](.claude/docs/project-status.md) - Current implementation status

## Key Architectural Decisions

### 1. Multi-Tenancy Model
- **Row-level isolation** using `organization_id` and `company_id`
- JWT-based authentication with tenant context
- All queries automatically filtered by tenant context

### 2. Technology Stack
- **Backend**: NestJS with TypeScript
- **API**: GraphQL (Apollo Server)
- **Database**: PostgreSQL with TypeORM
- **Cache**: Redis
- **Payment**: Stripe
- **Storage**: AWS S3

### 3. Security First
- No credit card storage (Stripe handles all payment data)
- JWT with short-lived access tokens (15 min)
- Row-level security enforced at the database level
- Rate limiting and DDOS protection

### 4. Scalability
- Designed for horizontal scaling
- Database read replicas for query performance
- Redis caching for frequently accessed data
- CDN for static assets

## Development Workflow

### Testing Commands
```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e

# All tests with coverage
npm run test:coverage
```

### Database Commands
```bash
# Generate migration
npm run db:migration:generate

# Run migrations
npm run db:migrate

# Seed database
npm run db:seed
```

### Code Quality
```bash
# Linting
npm run lint
npm run lint:fix

# Type checking
npm run typecheck

# Format code
npm run format
```

## API Endpoints

### GraphQL Endpoint
```
POST /graphql
```

### Health Check
```
GET /health
```

### Webhook Endpoints
```
POST /webhooks/stripe
```

## Environment Variables

```env
# Application
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/nebula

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

## Project Structure

```
nebula-api/
├── src/
│   ├── modules/          # Feature modules
│   │   ├── auth/        # Authentication & authorization
│   │   ├── tenant/      # Organization & company management
│   │   ├── product/     # Product catalog
│   │   ├── customer/    # Customer management
│   │   ├── order/       # Order processing
│   │   └── reporting/   # Analytics & reports
│   ├── common/          # Shared code
│   │   ├── decorators/  # Custom decorators
│   │   ├── filters/     # Exception filters
│   │   ├── guards/      # Auth guards
│   │   ├── interceptors/# Response interceptors
│   │   └── pipes/       # Validation pipes
│   ├── config/          # Configuration
│   └── database/        # Database setup
├── test/               # Test files
├── .claude/           # Claude-specific documentation
└── docker/            # Docker configuration
```

## Contact & Support

For questions or issues related to this project, please refer to the documentation in the `.claude/docs` directory or contact the development team.

## License

This is a proprietary software. All rights reserved.