import { registerAs } from '@nestjs/config';
import { CacheModuleOptions } from '@nestjs/cache-manager';
import * as redisStore from 'cache-manager-ioredis';

export default registerAs(
  'redis',
  (): CacheModuleOptions => ({
    store: redisStore,
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    ttl: 300, // 5 minutes default TTL
    max: 100, // Maximum number of items in cache
  }),
);
