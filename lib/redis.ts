import { Redis } from '@upstash/redis';

let redisInstance: Redis | null = null;

/**
 * Returns the singleton Upstash Redis client.
 * Lazily initialized to prevent build-time errors when environment variables are missing.
 */
export function getRedisClient(): Redis {
  if (redisInstance) {
    return redisInstance;
  }

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        '⚠️ [Upstash Redis] UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN is not set in environment.'
      );
    }
  }

  redisInstance = new Redis({
    url: url || 'https://placeholder.upstash.io',
    token: token || 'placeholder',
  });

  return redisInstance;
}

/**
 * Proxy export for direct method access: `redis.set(...)`, `redis.eval(...)`, etc.
 */
export const redis: Redis = new Proxy({} as Redis, {
  get(_target, prop, receiver) {
    const client = getRedisClient();
    const value = Reflect.get(client, prop, receiver);
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  },
});

export default redis;
