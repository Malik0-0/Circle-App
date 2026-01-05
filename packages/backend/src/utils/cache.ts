import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
let client: Redis | null = null;

export function getRedis() {
  if (!client) {
    client = new Redis(REDIS_URL, { maxRetriesPerRequest: null });
  }
  return client;
}

export async function cacheGet(key: string) {
  try {
    const c = getRedis();
    const raw = await c.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn('[cache] get failed', err);
    return null;
  }
}

export async function cacheSet(key: string, value: any, ttlSeconds = 60) {
  try {
    const c = getRedis();
    const str = JSON.stringify(value);
    if (ttlSeconds > 0) {
      await c.set(key, str, 'EX', ttlSeconds);
    } else {
      await c.set(key, str);
    }
  } catch (err) {
    console.warn('[cache] set failed', err);
  }
}

export async function cacheDel(...keys: string[]) {
  try {
    const c = getRedis();
    if (keys.length > 0) {
      await c.del(...keys);
    }
  } catch (err) {
    console.warn('[cache] del failed', err);
  }
}

export async function cacheDelPattern(pattern: string) {
  try {
    const c = getRedis();
    const keys = await c.keys(pattern);
    if (keys.length > 0) {
      await c.del(...keys);
    }
  } catch (err) {
    console.warn('[cache] delPattern failed', err);
  }
}