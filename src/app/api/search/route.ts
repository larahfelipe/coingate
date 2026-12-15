import { type NextRequest } from 'next/server';

import { z } from 'zod';

import { searchCoinGecko } from '@/server/coingecko/api';
import { searchPools } from '@/server/geckoterminal/api';
import { badRequest, json, jsonError } from '@/server/route';

const querySchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .transform((value) => value.toLowerCase());

export async function GET(request: NextRequest) {
  const query = querySchema.safeParse(
    request.nextUrl.searchParams.get('q') ?? '',
  );
  if (!query.success) return badRequest(query.error);

  const [gecko, pools] = await Promise.allSettled([
    searchCoinGecko(query.data),
    searchPools(query.data),
  ]);

  for (const result of [gecko, pools]) {
    if (result.status === 'rejected') console.error(result.reason);
  }

  if (gecko.status === 'rejected' && pools.status === 'rejected') {
    return jsonError(502, 'Search providers are unavailable right now.');
  }

  return json({
    coins: gecko.status === 'fulfilled' ? gecko.value.coins : [],
    exchanges: gecko.status === 'fulfilled' ? gecko.value.exchanges : [],
    pools: pools.status === 'fulfilled' ? pools.value : [],
    partial: gecko.status === 'rejected' || pools.status === 'rejected',
  });
}
