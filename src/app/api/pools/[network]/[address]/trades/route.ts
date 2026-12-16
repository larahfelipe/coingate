import { type NextRequest } from 'next/server';

import { z } from 'zod';

import { getPoolTrades, isKnownNetwork } from '@/server/geckoterminal/api';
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
const paramsSchema = z.object({ network: slugParam, address: addressParam });

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/pools/[network]/[address]/trades'>,
) {
  const limited = rateLimit(request, 'pool-trades', RATE_LIMIT);
  if (limited) return limited;

  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) return badRequest(params.error);

  try {
    if (!(await isKnownNetwork(params.data.network))) {
      return jsonError(404, 'Network not found.');
    }
    return json(await getPoolTrades(params.data.network, params.data.address), {
      cacheControl: CACHE_CONTROL.live,
    });
  } catch (error) {
    return upstreamFailure(error);
  }
}
