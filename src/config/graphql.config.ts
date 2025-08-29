import { registerAs } from '@nestjs/config';
import { ApolloDriverConfig } from '@nestjs/apollo';
import { join } from 'path';

interface GraphQLContext {
  req: unknown;
  res: unknown;
}

export default registerAs(
  'graphql',
  (): ApolloDriverConfig => ({
    autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
    sortSchema: true,
    playground: process.env.GRAPHQL_PLAYGROUND === 'true',
    debug: process.env.GRAPHQL_DEBUG === 'true',
    introspection: process.env.GRAPHQL_INTROSPECTION === 'true',
    context: ({ req, res }: GraphQLContext) => ({ req, res }),
    formatError: (error) => {
      const graphQLFormattedError = {
        message: error.message,
        code: error.extensions?.code || 'INTERNAL_ERROR',
        statusCode: error.extensions?.statusCode || 500,
        timestamp: new Date().toISOString(),
      };
      return graphQLFormattedError;
    },
  }),
);
