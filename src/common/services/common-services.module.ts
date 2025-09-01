import { Module, Global } from '@nestjs/common';
import { RedisModule } from '@nestjs-modules/ioredis';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RedisLockService } from './redis-lock.service';

@Global()
@Module({
  imports: [
    RedisModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'single',
        url: configService.get<string>('REDIS_URL', 'redis://localhost:6379'),
        options: {
          retryStrategy: (times: number) => Math.min(times * 50, 2000),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [RedisLockService],
  exports: [RedisLockService],
})
export class CommonServicesModule {}
