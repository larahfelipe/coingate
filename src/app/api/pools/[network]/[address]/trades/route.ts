import { z } from 'zod';

import { getPoolTrades } from '@/server/geckoterminal/api';
import { badRequest, json, upstreamFailure } from '@/server/route';
import { addressParam, slugParam } from '@/server/schema';

const paramsSchema = z.object({ network: slugParam, address: addressParam });

export async function GET(
  _request: Request,
  context: RouteContext<'/api/pools/[network]/[address]/trades'>,
) {
  const params = paramsSchema.safeParse(await context.params);
  if (!params.success) return badRequest(params.error);

  try {
    return json(await getPoolTrades(params.data.network, params.data.address));
  } catch (error) {
    return upstreamFailure(error);
  }
}
