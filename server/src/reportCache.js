import Redis from 'ioredis';

const redis = process.env.NODE_ENV === 'test'
  ? null
  : new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    lazyConnect: true,
    maxRetriesPerRequest: null,
  });
redis?.on('error', (error) => console.error('Redis connection error:', error));

export async function connectRedis() {
  if (redis && redis.status === 'wait') await redis.connect();
}

async function ensureRedis() {
  if (redis && redis.status === 'wait') await redis.connect();
}

export async function getCachedReport(userId, date) {
  if (!redis) return null;
  await ensureRedis();
  const versionKey = `sweety:report-version:${userId}`;
  const version = await redis.get(versionKey) || '0';
  const value = await redis.get(`sweety:report:${userId}:${version}:${date}`);
  return value ? JSON.parse(value) : null;
}

export async function cacheReport(userId, date, report) {
  if (!redis) return;
  await ensureRedis();
  const version = await redis.get(`sweety:report-version:${userId}`) || '0';
  await redis.set(`sweety:report:${userId}:${version}:${date}`, JSON.stringify(report), 'EX', 300);
}

export async function invalidateUserReports(userId) {
  if (!redis) return;
  await ensureRedis();
  await redis.incr(`sweety:report-version:${userId}`);
}

export async function closeRedis() {
  if (redis && redis.status === 'ready') await redis.quit();
}
