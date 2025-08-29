# Project Structure

_Last Updated: 2025-08-29_

```
.
├── .claude/
│   ├── agents/
│   ├── commands/
│   ├── docs/
│   ├── flashback/
│   ├── output-styles/
│   ├── scripts/
│   └── settings.json
├── .husky/
│   └── pre-commit
├── dist/                    # Compiled output (gitignored)
├── node_modules/           # Dependencies (gitignored)
├── src/
│   ├── app.controller.spec.ts
│   ├── app.controller.ts   # Root controller with health check
│   ├── app.module.ts       # Root application module
│   ├── app.service.ts      # Root application service
│   ├── main.ts            # Application entry point
│   ├── common/            # Shared utilities (future)
│   │   ├── decorators/    # Custom decorators
│   │   ├── dto/          # Shared DTOs
│   │   ├── enums/        # Shared enums
│   │   ├── exceptions/   # Custom exceptions
│   │   ├── filters/      # Exception filters
│   │   ├── guards/       # Auth guards
│   │   ├── interceptors/ # Request/response interceptors
│   │   ├── interfaces/   # Shared interfaces
│   │   ├── middleware/   # Custom middleware
│   │   ├── pipes/        # Validation pipes
│   │   └── utils/        # Utility functions
│   ├── config/            # Configuration module (future)
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   └── jwt.config.ts
│   └── modules/           # Feature modules (future)
│       ├── auth/          # Authentication module
│       │   ├── auth.controller.ts
│       │   ├── auth.module.ts
│       │   ├── auth.service.ts
│       │   ├── dto/
│       │   ├── guards/
│       │   └── strategies/
│       ├── customers/     # Customer management
│       │   ├── customers.controller.ts
│       │   ├── customers.module.ts
│       │   ├── customers.service.ts
│       │   ├── dto/
│       │   └── entities/
│       ├── inventory/     # Inventory management
│       │   ├── inventory.controller.ts
│       │   ├── inventory.module.ts
│       │   ├── inventory.service.ts
│       │   ├── dto/
│       │   └── entities/
│       ├── orders/        # Order processing
│       │   ├── orders.controller.ts
│       │   ├── orders.module.ts
│       │   ├── orders.service.ts
│       │   ├── dto/
│       │   └── entities/
│       ├── payments/      # Payment processing
│       │   ├── payments.controller.ts
│       │   ├── payments.module.ts
│       │   ├── payments.service.ts
│       │   ├── dto/
│       │   ├── entities/
│       │   └── providers/
│       └── products/      # Product management
│           ├── products.controller.ts
│           ├── products.module.ts
│           ├── products.service.ts
│           ├── dto/
│           │   ├── create-product.dto.ts
│           │   └── update-product.dto.ts
│           └── entities/
│               └── product.entity.ts
├── test/
│   ├── app.e2e-spec.ts    # E2E test for app controller
│   └── jest-e2e.json      # Jest E2E configuration
├── .dockerignore
├── .env.example           # Environment variables template
├── .gitignore
├── .prettierrc           # Prettier configuration
├── Dockerfile            # Docker container configuration
├── README.md            # Project documentation
├── docker-compose.yml   # Docker compose for local development
├── eslint.config.mjs    # ESLint configuration
├── nest-cli.json        # NestJS CLI configuration
├── package-lock.json    # Lock file for npm
├── package.json         # Project dependencies and scripts
├── tsconfig.build.json  # TypeScript build configuration
└── tsconfig.json        # TypeScript configuration

## Module Structure Pattern

Each feature module follows this consistent structure:

```
modules/[feature]/
├── [feature].controller.ts      # HTTP endpoints
├── [feature].controller.spec.ts # Controller tests
├── [feature].module.ts           # Module definition
├── [feature].service.ts          # Business logic
├── [feature].service.spec.ts     # Service tests
├── dto/                          # Data Transfer Objects
│   ├── create-[entity].dto.ts
│   ├── update-[entity].dto.ts
│   └── query-[entity].dto.ts
├── entities/                     # Database entities
│   └── [entity].entity.ts
├── interfaces/                   # TypeScript interfaces
│   └── [feature].interface.ts
├── exceptions/                   # Custom exceptions
│   └── [feature].exception.ts
└── providers/                    # External service providers
    └── [provider].provider.ts
```

## Configuration Files

### Build & Development
- `nest-cli.json` - NestJS CLI configuration
- `tsconfig.json` - TypeScript compiler options
- `tsconfig.build.json` - Production build configuration

### Code Quality
- `eslint.config.mjs` - ESLint rules and configuration
- `.prettierrc` - Prettier formatting rules
- `.husky/` - Git hooks for pre-commit checks

### Testing
- `jest.config.js` - Unit test configuration (if exists)
- `test/jest-e2e.json` - End-to-end test configuration

### Deployment
- `Dockerfile` - Container image definition
- `docker-compose.yml` - Local development environment
- `.dockerignore` - Files to exclude from Docker context

### Environment
- `.env.example` - Template for environment variables
- `.gitignore` - Git ignore patterns

## Key Directories

### `/src`
The main source code directory containing all application logic.

### `/src/modules`
Feature modules organized by domain (products, orders, customers, etc.).

### `/src/common`
Shared code used across multiple modules (guards, pipes, filters, etc.).

### `/src/config`
Application configuration modules for different environments.

### `/dist`
Compiled JavaScript output (auto-generated, not in version control).

### `/test`
End-to-end tests and testing utilities.

### `/.claude`
Project-specific Claude AI assistant configuration and documentation.

## Development Workflow

1. **Feature Development**: Create new modules in `/src/modules/`
2. **Shared Code**: Place reusable components in `/src/common/`
3. **Testing**: Write unit tests alongside code, E2E tests in `/test/`
4. **Building**: Run `npm run build` to compile to `/dist/`
5. **Running**: Use `npm run start:dev` for development with hot reload

## File Naming Conventions

- **Controllers**: `[feature].controller.ts`
- **Services**: `[feature].service.ts`
- **Modules**: `[feature].module.ts`
- **DTOs**: `[action]-[entity].dto.ts` (e.g., `create-product.dto.ts`)
- **Entities**: `[entity].entity.ts`
- **Tests**: `[file].spec.ts` for unit tests
- **E2E Tests**: `[feature].e2e-spec.ts`

## Import Paths

The project uses absolute imports from the `src` directory:

```typescript
// Good - absolute import
import { ProductsService } from 'src/modules/products/products.service';

// Avoid - relative imports for cross-module references
import { ProductsService } from '../products/products.service';
```

## Environment Variables

Key environment variables (see `.env.example`):

- `NODE_ENV` - Environment (development/production/test)
- `PORT` - Server port (default: 3000)
- `DATABASE_URL` - Database connection string
- `JWT_SECRET` - Secret for JWT tokens
- `API_PREFIX` - API route prefix (e.g., 'api/v1')

## Scripts Overview

Main npm scripts (from `package.json`):

- `npm run start` - Start the application
- `npm run start:dev` - Start with hot reload
- `npm run start:debug` - Start with debugging
- `npm run start:prod` - Start production build
- `npm run build` - Build the application
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix linting issues
- `npm run format` - Format code with Prettier
- `npm run test` - Run unit tests
- `npm run test:e2e` - Run end-to-end tests
- `npm run typecheck` - Check TypeScript types
```