import Redis from 'ioredis';

let redis: Redis | null = null;

export const CACHE_KEYS = {
  globalFeed: 'cache:feed:global',
  trends: 'cache:trends',
  profile: (handle: string) => `cache:profile:${handle.trim().toLowerCase()}`,
};

export const CACHE_TTL = {
  globalFeedSeconds: 30,
  trendsSeconds: 60,
  profileSeconds: 60,
};

export async function connectRedis() {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    console.log('REDIS_URL not found, skipping Redis cache');
    return;
  }

  redis = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    keepAlive: 10000,
    tls: url.startsWith('rediss://') ? {} : undefined,
  });

  redis.on('error', (err) => {
    // Upstash drops idle connections automatically; ioredis reconnects on its own
    if (err.message.includes('ECONNRESET')) return;
    console.log('Redis error:', err.message);
  });

  try {
    await redis.connect();
    console.log('Redis connected');
  } catch (err: any) {
    console.log('Redis connection failed, using MongoDB only:', err.message);
  }
}

export async function disconnectRedis() {
  if (redis) {
    await redis.quit().catch(() => {});
    redis = null;
  }
}

export function getRedisClient() {
  if (!redis || redis.status !== 'ready') return null;
  return redis;
}

export function getRedisStatus() {
  if (!process.env.REDIS_URL?.trim()) return 'disabled';
  if (!redis) return 'disconnected';
  return redis.status === 'ready' ? 'connected' : redis.status;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;

  try {
    const data = await client.get(key);
    return data ? (JSON.parse(data) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  const client = getRedisClient();
  if (!client) return;

  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // ignore cache write errors
  }
}

export async function cacheDel(...keys: string[]) {
  const client = getRedisClient();
  if (!client || keys.length === 0) return;

  try {
    await client.del(...keys);
  } catch {
    // ignore cache delete errors
  }
}