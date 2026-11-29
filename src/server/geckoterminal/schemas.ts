import { z } from 'zod';

import { decimal, nullableNumber, nullableString } from '../schema';

const reference = z
  .object({ data: z.object({ id: z.string(), type: z.string() }).nullish() })
  .nullish()
  .transform((value) => value?.data?.id ?? null);

const timeframes = z
  .object({ m5: decimal, h1: decimal, h6: decimal, h24: decimal })
  .partial()
  .nullish()
  .transform((value) => ({
    m5: value?.m5 ?? null,
    h1: value?.h1 ?? null,
    h6: value?.h6 ?? null,
    h24: value?.h24 ?? null,
  }));

const feePercentage = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) => {
    const text =
      typeof value === 'string' ? value.replace('%', '').trim() : value;
    if (text === null || text === undefined || text === '') return null;
    const parsed = Number(text);
    return Number.isFinite(parsed) && parsed >= 0 && parsed < 100
      ? parsed
      : null;
  });

const transactions = z
  .object({
    buys: nullableNumber,
    sells: nullableNumber,
    buyers: nullableNumber,
    sellers: nullableNumber,
  })
  .nullish()
  .transform((value) => {
    const buys = value?.buys ?? null;
    const sells = value?.sells ?? null;
    return {
      buys,
      sells,
      total: buys !== null && sells !== null ? buys + sells : null,
      buyers: value?.buyers ?? null,
      sellers: value?.sellers ?? null,
    };
  });

export const poolResourceSchema = z.object({
  id: z.string(),
  type: z.literal('pool'),
  attributes: z.object({
    address: z.string(),
    name: z.string(),
    pool_created_at: nullableString,
    base_token_price_usd: decimal,
    base_token_price_quote_token: decimal,
    quote_token_price_usd: decimal,
    pool_fee_percentage: feePercentage,
    fdv_usd: decimal,
    market_cap_usd: decimal,
    reserve_in_usd: decimal,
    price_change_percentage: timeframes,
    volume_usd: timeframes,
    transactions: z
      .object({ h1: transactions, h24: transactions })
      .partial()
      .nullish(),
  }),
  relationships: z.object({
    base_token: reference,
    quote_token: reference,
    dex: reference,
    network: reference,
  }),
});

const includedSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string(),
    type: z.literal('token'),
    attributes: z.object({
      address: z.string(),
      name: z.string(),
      symbol: z.string(),
      image_url: nullableString,
      coingecko_coin_id: nullableString,
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('dex'),
    attributes: z.object({ name: z.string() }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('network'),
    attributes: z.object({ name: z.string() }),
  }),
]);

const included = z
  .array(z.unknown())
  .nullish()
  .transform((items) =>
    (items ?? []).flatMap((item) => {
      const parsed = includedSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    }),
  );

export type IncludedResource = z.output<typeof includedSchema>;

export const poolListSchema = z.object({
  data: z.array(poolResourceSchema),
  included,
});

export const poolSchema = z.object({
  data: poolResourceSchema,
  included,
});

export const networksSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      attributes: z.object({
        name: z.string(),
        coingecko_asset_platform_id: nullableString,
      }),
    }),
  ),
  links: z.object({ next: z.string().nullish() }).optional(),
});

export const ohlcvSchema = z.object({
  data: z.object({
    attributes: z.object({
      ohlcv_list: z.array(
        z.tuple(
          [
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
          ],
          z.unknown(),
        ),
      ),
    }),
  }),
});

export const tradesSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      attributes: z.object({
        kind: z.enum(['buy', 'sell']),
        tx_hash: z.string(),
        tx_from_address: z.string(),
        block_timestamp: z.string(),
        from_token_amount: decimal,
        to_token_amount: decimal,
        price_from_in_usd: decimal,
        price_to_in_usd: decimal,
        volume_in_usd: decimal,
      }),
    }),
  ),
});
