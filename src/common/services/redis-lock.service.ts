import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import Redlock, { Lock } from 'redlock';

@Injectable()
export class RedisLockService implements OnModuleDestroy {
  private redlock: Redlock;

  constructor(@InjectRedis() redis: Redis) {
    this.redlock = new Redlock([redis], {
      retryCount: 10,
      retryDelay: 200,
      retryJitter: 200,
      driftFactor: 0.01,
    });

    this.redlock.on('error', (error: Error) => {
      console.error('Redlock error:', error);
    });
  }

  async acquireLock(resource: string, ttl = 5000): Promise<Lock> {
    try {
      return await this.redlock.acquire([`locks:${resource}`], ttl);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Failed to acquire lock for resource ${resource}: ${message}`,
      );
    }
  }

  async releaseLock(lock: Lock): Promise<void> {
    try {
      await lock.release();
    } catch (error) {
      console.error('Failed to release lock:', error);
    }
  }

  async extendLock(lock: Lock, ttl: number): Promise<Lock> {
    try {
      return await lock.extend(ttl);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to extend lock: ${message}`);
    }
  }

  async withLock<T>(
    resource: string,
    operation: () => Promise<T>,
    ttl = 5000,
  ): Promise<T> {
    const lock = await this.acquireLock(resource, ttl);
    try {
      return await operation();
    } finally {
      await this.releaseLock(lock);
    }
  }

  async tryWithLock<T>(
    resource: string,
    operation: () => Promise<T>,
    ttl = 5000,
    retries = 0,
  ): Promise<T | null> {
    try {
      const lock = await this.redlock.acquire([`locks:${resource}`], ttl, {
        retryCount: retries,
      });
      try {
        return await operation();
      } finally {
        await this.releaseLock(lock);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`Could not acquire lock for ${resource}:`, message);
      return null;
    }
  }

  async onModuleDestroy() {
    await this.redlock.quit();
  }
}
