type RequestLike = { headers: Pick<Headers, 'get'> };

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type RateLimitConfig = {
  limit: number;
  windowMs: number;
};

type RateLimitResult =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

const MAX_BUCKETS = 2_000;
const buckets = new Map<string, RateLimitBucket>();

export const resetRateLimits = () => buckets.clear();

const extractClientKey = (request: RequestLike): string => {
  const forwarded = request.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  const raw = first || realIp || 'unknown';
  return raw.slice(0, 64);
};

const pruneBuckets = (now: number) => {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
};

export function checkRateLimit(
  request: RequestLike,
  scope: string,
  { limit, windowMs }: RateLimitConfig,
  now = Date.now(),
): RateLimitResult {
  const key = `${scope}:${extractClientKey(request)}`;
  const existing = buckets.get(key);

  if (existing && existing.resetAt > now) {
    if (existing.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((existing.resetAt - now) / 1_000),
        ),
      };
    }
    existing.count += 1;
    return { allowed: true };
  }

  if (existing) {
    buckets.delete(key);
  } else if (buckets.size >= MAX_BUCKETS) {
    pruneBuckets(now);
  }

  buckets.set(key, { count: 1, resetAt: now + windowMs });
  return { allowed: true };
}
