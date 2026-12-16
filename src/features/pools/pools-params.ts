import { z } from 'zod';

import { MAX_POOL_PAGES } from '@/server/geckoterminal/api';
import { slugParam } from '@/server/schema';

import { DEFAULT_TVL_FLOOR, TVL_FLOORS, type TvlFloor } from './pool-links';

const TVL_FLOOR_IDS = Object.keys(TVL_FLOORS) as [TvlFloor, ...TvlFloor[]];

const poolsParamsSchema = z.object({
  network: slugParam
    .transform((value) => value.toLowerCase())
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).max(MAX_POOL_PAGES).catch(1),
  tvl: z.enum(TVL_FLOOR_IDS).catch(DEFAULT_TVL_FLOOR),
});

export type PoolsParams = { network?: string; page: number; tvl: TvlFloor };

export const parsePoolsParams = (
  params: Record<string, string | string[] | undefined>,
): PoolsParams => {
  const { network, page, tvl } = poolsParamsSchema.parse({
    network: params.network,
    page: params.page ?? 1,
    tvl: params.tvl ?? DEFAULT_TVL_FLOOR,
  });
  return { network, page: network ? page : 1, tvl };
};
