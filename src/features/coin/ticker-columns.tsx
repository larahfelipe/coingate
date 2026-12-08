'use client';

import Link from 'next/link';

import { createDataColumnHelper } from '@/components/data-table/features';
import { ExternalLink } from '@/components/data/external-link';
import { Price } from '@/components/data/price';
import { RelativeTime } from '@/components/data/relative-time';
import { TokenIcon } from '@/components/data/token-icon';
import { TrustScore } from '@/components/data/trust-score';
import { formatCompactUsd, formatPercent, formatUsd } from '@/lib/format';
import { type MarketTicker } from '@/types';

const helper = createDataColumnHelper<MarketTicker>();

const numeric = (value: number | null) => value ?? undefined;

const TRUST_RANK = { green: 3, yellow: 2, red: 1 } as const;

const depthColumn = (
  id: 'depthUpUsd' | 'depthDownUsd',
  header: string,
  label: string,
  hint: string,
) =>
  helper.accessor((ticker) => numeric(ticker[id]), {
    id,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label, hint },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  });

export const TICKER_COLUMNS = helper.columns([
  helper.accessor('exchangeName', {
    header: 'Exchange',
    sortFn: 'text',
    meta: { className: 'min-w-40' },
    cell: ({ row }) => (
      <Link
        href={`/exchanges/${row.original.exchangeId}`}
        className="flex items-center gap-2.5 font-medium hover:underline"
      >
        <TokenIcon
          src={row.original.exchangeLogo}
          name={row.original.exchangeName}
          size={20}
        />

        <span className="truncate">{row.original.exchangeName}</span>
      </Link>
    ),
  }),
  helper.accessor('base', {
    id: 'coin',
    header: 'Coin',
    sortFn: 'text',
    meta: { className: 'font-medium' },
    cell: ({ row, getValue }) =>
      row.original.coinId ? (
        <Link
          href={`/coins/${row.original.coinId}`}
          className="hover:underline"
        >
          {getValue()}
        </Link>
      ) : (
        getValue()
      ),
  }),
  helper.accessor((ticker) => `${ticker.base}/${ticker.target}`, {
    id: 'pair',
    header: 'Pair',
    sortFn: 'text',
    cell: ({ row, getValue }) =>
      row.original.tradeUrl ? (
        <ExternalLink href={row.original.tradeUrl} className="text-primary">
          {getValue()}
        </ExternalLink>
      ) : (
        getValue()
      ),
  }),
  helper.accessor((ticker) => numeric(ticker.priceUsd), {
    id: 'price',
    header: 'Price',
    sortUndefined: 'last',
    meta: { align: 'right' },
    cell: ({ getValue }) => <Price value={getValue()} />,
  }),
  helper.accessor((ticker) => numeric(ticker.spreadPercentage), {
    id: 'spread',
    header: 'Spread',
    sortUndefined: 'last',
    meta: {
      align: 'right',
      label: 'Bid–ask spread',
      hint: 'Gap between the best buy and sell orders, as a share of the price, as reported by CoinGecko. Lower is better.',
    },
    cell: ({ getValue }) => formatPercent(getValue()),
  }),
  depthColumn(
    'depthUpUsd',
    '+2% depth',
    'Order book depth, +2%',
    'USD value of the sell orders within 2% above the price: roughly what it costs to move the price up 2%. Reported by CoinGecko.',
  ),
  depthColumn(
    'depthDownUsd',
    '−2% depth',
    'Order book depth, −2%',
    'USD value of the buy orders within 2% below the price: roughly what it costs to move the price down 2%. Reported by CoinGecko.',
  ),
  helper.accessor((ticker) => numeric(ticker.volumeUsd), {
    id: 'volume',
    header: '24h volume',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right' },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  }),
  helper.accessor(
    (ticker) => (ticker.trustScore ? TRUST_RANK[ticker.trustScore] : undefined),
    {
      id: 'trust',
      header: 'Trust',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: {
        label: 'Trust score',
        hint: 'CoinGecko’s trust score for this market: green, yellow or red.',
      },
      cell: ({ row }) => <TrustScore value={row.original.trustScore} />,
    },
  ),
  helper.accessor(
    (ticker) =>
      ticker.lastTradedAt ? Date.parse(ticker.lastTradedAt) : undefined,
    {
      id: 'updated',
      header: 'Last traded',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: {
        align: 'right',
        className: 'text-muted-foreground whitespace-nowrap',
      },
      cell: ({ row }) => <RelativeTime value={row.original.lastTradedAt} />,
    },
  ),
]);
