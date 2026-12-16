import { type NextRequest } from 'next/server';

import { z } from 'zod';

import {
  getPoolCandles,
  isKnownNetwork,
  POOL_INTERVALS,
} from '@/server/geckoterminal/api';
import {
  badRequest,
  CACHE_CONTROL,
  json,
  jsonError,
  rateLimit,
  upstreamFailure,
} from '@/server/route';
import { addressParam, slugParam } from '@/server/schema';

const RATE_LIMIT = { limit: 120, windowMs: 60_000 };

const querySchema = z.object({
  network: slugParam,
  address: addressParam,
  timeframe: z.enum(POOL_INTERVALS),
});

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/pools/[network]/[address]/ohlcv'>,
) {
  const limited = rateLimit(request, 'pool-ohlcv', RATE_LIMIT);
  if (limited) return limited;

  const query = querySchema.safeParse({
    ...(await context.params),
    timeframe: request.nextUrl.searchParams.get('timeframe') || '1h',
  });
  if (!query.success) return badRequest(query.error);

  try {
    const { network, address, timeframe } = query.data;
    if (!(await isKnownNetwork(network))) {
      return jsonError(404, 'Network not found.');
    }
    return json(await getPoolCandles(network, address, timeframe), {
      cacheControl:
        timeframe === '1d' ? CACHE_CONTROL.frequent : CACHE_CONTROL.live,
    });
  } catch (error) {
    return upstreamFailure(error);
  }
}
