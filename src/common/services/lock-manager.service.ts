import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Logger } from '@nestjs/common';

interface LockEntry {
  promise: Promise<any>;
  timestamp: number;
  timeoutId?: NodeJS.Timeout;
}

/**
 * Lock Manager with automatic cleanup to prevent memory leaks
 * Manages operation locks with timeouts and periodic cleanup
 */
@Injectable()
export class LockManager implements OnModuleDestroy {
  private readonly logger = new Logger(LockManager.name);
  private readonly locks = new Map<string, LockEntry>();
  private readonly LOCK_TIMEOUT = 5 * 60 * 1000; // 5 minutes
  private readonly CLEANUP_INTERVAL = 60 * 1000; // 1 minute
  private cleanupTimer?: NodeJS.Timeout;

  constructor() {
    this.startCleanupTimer();
  }

  /**
   * Acquire a lock for a specific key and execute an operation
   * If a lock already exists, wait for it to complete before executing
   */
  async acquireLock<T>(key: string, operation: () => Promise<T>): Promise<T> {
    // Wait for existing lock if present
    const existingLock = this.locks.get(key);
    if (existingLock) {
      try {
        await existingLock.promise;
      } catch {
        // Ignore errors from previous operations
      }
    }

    const lockEntry: LockEntry = {
      promise: operation(),
      timestamp: Date.now(),
    };

    // Auto-cleanup after timeout
    lockEntry.timeoutId = setTimeout(() => {
      this.releaseLock(key);
      this.logger.warn(`Lock timeout for key: ${key}`);
    }, this.LOCK_TIMEOUT);

    this.locks.set(key, lockEntry);

    try {
      const result = await lockEntry.promise;
      this.releaseLock(key);
      return result;
    } catch (error) {
      this.releaseLock(key);
      throw error;
    }
  }

  /**
   * Check if a lock exists for a specific key
   */
  hasLock(key: string): boolean {
    return this.locks.has(key);
  }

  /**
   * Get the number of active locks
   */
  getActiveLockCount(): number {
    return this.locks.size;
  }

  /**
   * Release a lock for a specific key
   */
  private releaseLock(key: string): void {
    const lock = this.locks.get(key);
    if (lock) {
      if (lock.timeoutId) {
        clearTimeout(lock.timeoutId);
      }
      this.locks.delete(key);
    }
  }

  /**
   * Start periodic cleanup timer to remove stale locks
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      let cleanedCount = 0;

      for (const [key, lock] of this.locks.entries()) {
        if (now - lock.timestamp > this.LOCK_TIMEOUT) {
          this.releaseLock(key);
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        this.logger.log(`Cleaned up ${cleanedCount} stale locks`);
      }
    }, this.CLEANUP_INTERVAL);
  }

  /**
   * Cleanup on module destroy
   */
  onModuleDestroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    // Clear all remaining locks
    for (const [, lock] of this.locks.entries()) {
      if (lock.timeoutId) {
        clearTimeout(lock.timeoutId);
      }
    }

    this.locks.clear();
    this.logger.log('Lock manager destroyed, all locks cleared');
  }
}
