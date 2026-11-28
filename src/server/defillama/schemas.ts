import { z } from 'zod';

import { nullableNumber, nullableString } from '../schema';

export const chainsSchema = z.array(
  z.object({
    name: z.string(),
    tvl: nullableNumber,
    tokenSymbol: nullableString,
    gecko_id: nullableString,
  }),
);

export const tvlHistorySchema = z.array(
  z.object({ date: z.coerce.number(), tvl: nullableNumber }),
);

export const protocolsSchema = z.array(
  z.object({
    id: z.coerce.string(),
    name: z.string(),
    slug: z.string(),
    logo: nullableString,
    category: nullableString,
    chains: z.array(z.string()).nullish(),
    chainTvls: z.record(z.string(), z.unknown()).nullish(),
    tvl: nullableNumber,
    change_1d: nullableNumber,
    change_7d: nullableNumber,
    mcap: nullableNumber,
    url: nullableString,
  }),
);
