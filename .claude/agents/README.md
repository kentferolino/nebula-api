# Claude Code Agents

This directory contains specialized agents for various development tasks in the Nebula API project.

## Available Agents

### Development & Architecture
- **architect** - System architecture design and optimization
- **graphql-architect** - GraphQL schema, resolvers, and federation design
- **javascript-pro** - Modern JavaScript/TypeScript expertise

### Testing & Quality
- **tester** - Testing patterns for unit, integration, and component tests
- **test-automator** - Comprehensive test suite creation for NestJS applications (unit, integration, E2E)

### Debugging & Performance
- **debug-detective** - Systematic debugging and issue investigation
- **perf-optimizer** - Performance bottleneck identification and optimization

### DevOps & Workflow
- **pr** - Pull request workflows and code reviews
- **taskmaster** - Task management and development workflow

### Research & Learning
- **tech-researcher** - Technology evaluation and comparison
- **learner** - Documentation improvement from development mistakes
- **ux-designer** - User experience optimization and interface design

## Usage

These agents can be invoked using the Task tool in Claude Code. Each agent has specific expertise and should be used when their specialized knowledge is needed.

### Example Usage

```
// For creating comprehensive tests
Use the test-automator agent to create a full test suite for the authentication module

// For debugging complex issues
Use the debug-detective agent to investigate the state management bug

// For GraphQL optimization
Use the graphql-architect agent to optimize our resolver performance
```

## Agent Details

### test-automator (NEW)
**Specialization**: Comprehensive test creation for NestJS applications
- Unit testing for services, guards, pipes, decorators
- Integration testing for modules and database operations
- E2E testing for complete API flows
- Test data management with factories and fixtures
- Multi-tenant isolation testing
- JWT authentication testing
- Performance benchmarking

The test-automator agent follows NestJS best practices and creates tests using Jest, Supertest, and TypeORM testing utilities.