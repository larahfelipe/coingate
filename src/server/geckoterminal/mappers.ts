import { type z } from 'zod';

import {
  type Candle,
  type DexNetwork,
  type Pool,
  type PoolPriceHistory,
  type PoolToken,
  type PoolTrade,
  type SearchResults,
} from '@/types';

import { EVM_ADDRESS } from '../chain/networks';
import { safeHttpsUrl } from '../schema';
import { isValidUnixSeconds, toTimeSeries } from '../series';
import { feeFromPoolName } from './pool-fee';
import {
  type IncludedResource,
  type ohlcvSchema,
  type poolResourceSchema,
  type tradesSchema,
} from './schemas';

const DAY_SECONDS = 86_400;
export const PRICE_HISTORY_DAYS = 30;

type PoolResource = z.output<typeof poolResourceSchema>;

const EMPTY_TRANSACTIONS = {
  buys: null,
  sells: null,
  total: null,
  buyers: null,
  sellers: null,
};

export const normalizePoolAddress = (address: string) =>
  EVM_ADDRESS.test(address) ? address.toLowerCase() : address;

export const stripPrefix = (id: string, suffix: string) => {
  const target = `_${suffix}`;
  if (id.endsWith(target)) return id.slice(0, -target.length) || null;
  if (
    EVM_ADDRESS.test(suffix) &&
    id.toLowerCase().endsWith(target.toLowerCase())
  ) {
    return id.slice(0, -target.length) || null;
  }
  return null;
};

const stripNetwork = (id: string, network: string) =>
  id.startsWith(`${network}_`) ? id.slice(network.length + 1) : id;

export const resolveNetworkId = (
  resource: Pick<PoolResource, 'id' | 'attributes' | 'relationships'>,
  explicitNetwork?: string,
) =>
  explicitNetwork ??
  resource.relationships.network ??
  stripPrefix(resource.id, resource.attributes.address) ??
  resource.id.split('_')[0] ??
  resource.id;

export const indexIncluded = (items: IncludedResource[]) =>
  new Map(items.map((item) => [`${item.type}:${item.id}`, item]));

export const includedToken = (
  included: Map<string, IncludedResource>,
  id: string | null,
) => {
  const resource = id ? included.get(`token:${id}`) : undefined;
  return resource?.type === 'token' ? resource : undefined;
};

export const buildPlatformNetworkMap = (networks: readonly DexNetwork[]) =>
  new Map(
    networks.flatMap((network) =>
      network.coingeckoPlatformId
        ? [[network.coingeckoPlatformId, network.id] as const]
        : [],
    ),
  );

export const toPool = (
  resource: PoolResource,
  included: Map<string, IncludedResource>,
  networkNames: Map<string, string>,
  fetchedAt: number,
  explicitNetwork?: string,
): Pool => {
  const { attributes, relationships } = resource;
  const networkId = resolveNetworkId(resource, explicitNetwork);
  const [baseSymbol = '', quoteSymbol = ''] = attributes.name
    .split(' / ')
    .map((part) => part.split(' ')[0] ?? '');

  const token = (id: string | null, fallbackSymbol: string): PoolToken => {
    const found = includedToken(included, id);
    if (found) {
      return {
        address: found.attributes.address,
        name: found.attributes.name,
        symbol: found.attributes.symbol,
        image: safeHttpsUrl(found.attributes.image_url),
        coingeckoId: found.attributes.coingecko_coin_id,
      };
    }
    return {
      address: id ? stripNetwork(id, networkId) : '',
      name: fallbackSymbol,
      symbol: fallbackSymbol,
      image: null,
      coingeckoId: null,
    };
  };

  const dex = relationships.dex
    ? included.get(`dex:${relationships.dex}`)
    : undefined;
  const network = included.get(`network:${networkId}`);
  const baseToken = token(relationships.base_token, baseSymbol);
  const quoteToken = token(relationships.quote_token, quoteSymbol);

  const feePercentage =
    attributes.pool_fee_percentage ??
    feeFromPoolName(
      attributes.name,
      includedToken(included, relationships.base_token)?.attributes.symbol,
      includedToken(included, relationships.quote_token)?.attributes.symbol,
    );

  return {
    id: resource.id,
    address: attributes.address,
    name: attributes.name,
    network: {
      id: networkId,
      name:
        network?.type === 'network'
          ? network.attributes.name
          : (networkNames.get(networkId) ?? networkId),
    },
    dex: {
      name:
        dex?.type === 'dex' ? dex.attributes.name : (relationships.dex ?? ''),
    },
    baseToken,
    quoteToken,
    priceUsd: attributes.base_token_price_usd,
    priceInQuote: attributes.base_token_price_quote_token,
    quotePriceUsd: attributes.quote_token_price_usd,
    feePercentage,
    priceChange: attributes.price_change_percentage,
    volumeUsd: attributes.volume_usd,
    transactions: {
      h24: attributes.transactions?.h24 ?? EMPTY_TRANSACTIONS,
    },
    liquidityUsd: attributes.reserve_in_usd,
    fdvUsd: attributes.fdv_usd,
    marketCapUsd: attributes.market_cap_usd,
    createdAt: attributes.pool_created_at,
    fetchedAt,
  };
};

export const toPoolSearchResult = (
  resource: PoolResource,
  included: Map<string, IncludedResource>,
): SearchResults['pools'][number] => {
  const { attributes, relationships } = resource;
  const networkId = resolveNetworkId(resource);
  const dex = relationships.dex
    ? included.get(`dex:${relationships.dex}`)
    : undefined;
  const network = included.get(`network:${networkId}`);

  return {
    id: resource.id,
    network: networkId,
    networkName:
      network?.type === 'network' ? network.attributes.name : networkId,
    address: attributes.address,
    name: attributes.name,
    dexName:
      dex?.type === 'dex' ? dex.attributes.name : (relationships.dex ?? ''),
    liquidityUsd: attributes.reserve_in_usd,
  };
};

export const toCandles = (
  ohlcvList: z.output<typeof ohlcvSchema>['data']['attributes']['ohlcv_list'],
): Candle[] => {
  const candles = new Map<number, Candle>();
  for (const [time, open, high, low, close, volume] of ohlcvList) {
    if (!isValidUnixSeconds(time)) continue;
    candles.set(time, { time, open, high, low, close, volume });
  }
  return [...candles.values()].sort((a, b) => a.time - b.time);
};

export const toPriceHistory = (
  ohlcvList: z.output<typeof ohlcvSchema>['data']['attributes']['ohlcv_list'],
  nowSeconds = Date.now() / 1_000,
): PoolPriceHistory => {
  const to = nowSeconds;
  const from = to - PRICE_HISTORY_DAYS * DAY_SECONDS;
  const closes = toTimeSeries(
    ohlcvList.map(([time, , , , close]) => [time, close > 0 ? close : null]),
  );
  const start = closes.findIndex(({ time }) => time >= from);

  return {
    points: start === -1 ? [] : closes.slice(start),
    opening: (start === -1 ? closes.at(-1) : closes[start - 1])?.value ?? null,
    from,
    to,
  };
};

export const toPoolTrades = (
  items: z.output<typeof tradesSchema>['data'],
): PoolTrade[] => {
  const seen = new Set<string>();
  const trades: PoolTrade[] = [];

  for (const { id, attributes } of items) {
    if (seen.has(id)) continue;
    seen.add(id);
    const isBuy = attributes.kind === 'buy';
    trades.push({
      id,
      kind: attributes.kind,
      timestamp: attributes.block_timestamp,
      txHash: attributes.tx_hash,
      maker: attributes.tx_from_address,
      baseAmount: isBuy
        ? attributes.to_token_amount
        : attributes.from_token_amount,
      priceUsd: isBuy
        ? attributes.price_to_in_usd
        : attributes.price_from_in_usd,
      volumeUsd: attributes.volume_in_usd,
    });
    if (trades.length >= 50) break;
  }

  return trades;
};
