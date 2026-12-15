import { z } from 'zod';

import { getPoolTrades } from '@/server/geckoterminal/api';
import {
  badRequest,
  CACHE_CONTROL,
  json,
  upstreamFailure,
} from '@/server/route';
import { addressParam, slugParam } from '@/server/schema';

const paramsSchema = z.object({ network: slugParam, address: addressParam });

export async function GET(
  _request: Request,
  context: RouteContext<'/api/pools/[network]/[address]/trades'>,
) {
  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) return badRequest(params.error);

  try {
    return json(await getPoolTrades(params.data.network, params.data.address), {
      cacheControl: CACHE_CONTROL.live,
    });
  } catch (error) {
    return upstreamFailure(error);
  }
}
