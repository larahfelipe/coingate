import { type NextRequest } from 'next/server';

import { z } from 'zod';

import { CHART_RANGES, getCoinChart } from '@/server/coingecko/api';
import {
  badRequest,
  CACHE_CONTROL,
  json,
  rateLimit,
  upstreamFailure,
} from '@/server/route';
import { slugParam } from '@/server/schema';

const RATE_LIMIT = { limit: 120, windowMs: 60_000 };

const querySchema = z.object({
  id: slugParam,
  days: z.enum(CHART_RANGES),
});

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/coins/[id]/chart'>,
) {
  const limited = rateLimit(request, 'coin-chart', RATE_LIMIT);
  if (limited) return limited;

  const query = querySchema.safeParse({
    id: (await context.params).id,
    days: request.nextUrl.searchParams.get('days') || '7',
  });
  if (!query.success) return badRequest(query.error);

  try {
    return json(await getCoinChart(query.data.id, query.data.days), {
      cacheControl:
        query.data.days === '1' ? CACHE_CONTROL.live : CACHE_CONTROL.frequent,
    });
  } catch (error) {
    return upstreamFailure(error);
  }
}
