import { type NextRequest } from 'next/server';

import { z } from 'zod';

import { searchCoinGecko } from '@/server/coingecko/api';
import { searchPools } from '@/server/geckoterminal/api';
import { isRateLimited, UpstreamError } from '@/server/http';
import {
  badRequest,
  CACHE_CONTROL,
  json,
  jsonError,
  rateLimit,
} from '@/server/route';

const RATE_LIMIT = { limit: 60, windowMs: 60_000 };

const querySchema = z
  .string()
  .refine(
    (value) => !/[\x00-\x1f\x7f]/.test(value),
    'Search query contains invalid characters.',
  )
  .transform((value) => value.trim().replace(/\s+/g, ' ').toLowerCase())
  .pipe(
    z
      .string()
      .min(2, 'Search query must be at least 2 characters.')
      .max(64, 'Search query must be 64 characters or fewer.'),
  );

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, 'search', RATE_LIMIT);
  if (limited) return limited;

  const query = querySchema.safeParse(
    request.nextUrl.searchParams.get('q') ?? '',
  );
  if (!query.success) return badRequest(query.error);

  const [gecko, pools] = await Promise.allSettled([
    searchCoinGecko(query.data),
    searchPools(query.data),
  ]);

  for (const result of [gecko, pools]) {
    if (result.status === 'rejected') {
      console.error(
        result.reason instanceof Error ? result.reason.message : result.reason,
      );
    }
  }

  if (gecko.status === 'rejected' && pools.status === 'rejected') {
    const reasons = [gecko.reason, pools.reason];
    const rateLimited = reasons.find(isRateLimited);
    if (rateLimited) {
      const retryAfterSeconds =
        rateLimited instanceof UpstreamError
          ? rateLimited.retryAfterSeconds
          : undefined;
      return jsonError(
        503,
        'Search providers are rate limited right now. Please retry shortly.',
        retryAfterSeconds
          ? { 'retry-after': String(retryAfterSeconds) }
          : undefined,
      );
    }
    return jsonError(502, 'Search providers are unavailable right now.');
  }

  const partial = gecko.status === 'rejected' || pools.status === 'rejected';

  return json(
    {
      coins: gecko.status === 'fulfilled' ? gecko.value.coins : [],
      exchanges: gecko.status === 'fulfilled' ? gecko.value.exchanges : [],
      pools: pools.status === 'fulfilled' ? pools.value : [],
      partial,
    },
    { cacheControl: partial ? CACHE_CONTROL.noStore : CACHE_CONTROL.frequent },
  );
}
