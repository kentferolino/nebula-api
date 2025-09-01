declare module 'redlock' {
  import { Redis } from 'ioredis';

  export interface Options {
    retryCount?: number;
    retryDelay?: number;
    retryJitter?: number;
    driftFactor?: number;
  }

  export class Lock {
    release(): Promise<void>;
    extend(ttl: number): Promise<Lock>;
  }

  export default class Redlock {
    constructor(clients: Redis[], options?: Options);
    acquire(resources: string[], ttl: number, options?: Options): Promise<Lock>;
    quit(): Promise<void>;
    on(event: string, handler: (error: Error) => void): void;
  }
}
