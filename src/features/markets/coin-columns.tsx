'use client';

import Link from 'next/link';

import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { CompactUsd } from '@/components/data/compact-usd';
import { LivePrice } from '@/components/data/live-price';
import { PercentChange } from '@/components/data/percent-change';
import { Progress } from '@/components/data/progress';
import { Sparkline } from '@/components/data/sparkline';
import { TokenIcon } from '@/components/data/token-icon';
import { WatchlistButton } from '@/features/watchlist/watchlist-button';
import { formatCompact, formatPercent } from '@/lib/format';
import { coinHref } from '@/lib/routes';
import { circulatingShare } from '@/lib/supply';
import { type CoinMarket } from '@/types';

const helper = createDataColumnHelper<CoinMarket>();

export const SORTABLE_COIN_COLUMNS = [
  'rank',
  'name',
  'price',
  'change1h',
  'change24h',
  'change7d',
  'volume24h',
  'marketCap',
  'fdv',
  'circulatingSupply',
] as const;

const changeColumn = (
  id: 'change1h' | 'change24h' | 'change7d',
  header: string,
) =>
  helper.accessor((coin) => numericValue(coin[id]), {
    id,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: `${header} change` },
    cell: ({ getValue }) => <PercentChange value={getValue()} />,
  });

const usdColumn = (id: 'volume24h' | 'marketCap' | 'fdv', header: string) =>
  helper.accessor((coin) => numericValue(coin[id]), {
    id,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: header },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  });

export const COIN_COLUMNS = helper.columns([
  helper.display({
    id: 'watchlist',
    header: () => <span className="sr-only">Watchlist</span>,
    enableHiding: false,
    meta: { className: 'w-9 pr-0 pl-2 max-sm:w-8 max-sm:pl-1.5' },
    cell: ({ row }) => (
      <WatchlistButton
        id={row.original.id}
        name={row.original.name}
        className="relative z-[1]"
      />
    ),
  }),
  helper.accessor((coin) => numericValue(coin.rank), {
    id: 'rank',
    header: '#',
    sortUndefined: 'last',
    enableHiding: false,
    meta: {
      className: 'w-12 text-muted-foreground tabular max-sm:hidden',
      label: 'Rank',
    },
    cell: ({ getValue }) => getValue() ?? '—',
  }),
  helper.accessor('name', {
    id: 'name',
    header: 'Coin',
    sortFn: 'text',
    enableHiding: false,
    meta: {
      className: 'min-w-36 sm:min-w-44',
      label: 'Coin',
    },
    cell: ({ row }) => (
      <div className="flex items-center gap-2.5">
        <TokenIcon src={row.original.image} name={row.original.name} />

        <Link
          href={coinHref(row.original.id)}
          className="flex min-w-0 flex-col after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset sm:flex-row sm:items-baseline sm:gap-1.5"
        >
          <span className="max-w-32 truncate font-medium sm:max-w-40">
            {row.original.name}
          </span>

          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            {row.original.rank !== null && (
              <span className="tabular sm:hidden">{`#${row.original.rank}`}</span>
            )}

            <span>{row.original.symbol}</span>
          </span>
        </Link>
      </div>
    ),
  }),
  helper.accessor((coin) => numericValue(coin.price), {
    id: 'price',
    header: 'Price',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: 'Price' },
    cell: ({ row }) => (
      <LivePrice value={row.original.price} className="font-medium" />
    ),
  }),
  changeColumn('change1h', '1h'),
  changeColumn('change24h', '24h'),
  changeColumn('change7d', '7d'),
  usdColumn('volume24h', '24h volume'),
  usdColumn('marketCap', 'Market cap'),
  usdColumn('fdv', 'FDV'),
  helper.accessor((coin) => numericValue(coin.circulatingSupply), {
    id: 'circulatingSupply',
    header: 'Circulating supply',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: 'Circulating supply' },
    cell: ({ row }) => {
      const { circulatingSupply, maxSupply, symbol } = row.original;
      const share = circulatingShare(circulatingSupply, maxSupply);

      return (
        <div className="ml-auto flex w-32 flex-col items-end gap-1.5">
          <span className="flex items-baseline gap-1">
            {formatCompact(circulatingSupply)}

            <span className="text-xs text-muted-foreground">{symbol}</span>
          </span>

          {share !== null && (
            <Progress
              value={share}
              tone="muted"
              label={`${formatPercent(share)} of max supply in circulation`}
              className="h-1 w-full"
            />
          )}
        </div>
      );
    },
  }),
  helper.display({
    id: 'sparkline',
    header: 'Last 7 days',
    meta: { align: 'right', label: 'Last 7 days', className: 'py-1.5' },
    cell: ({ row }) => (
      <Sparkline
        data={row.original.sparkline7d}
        className="ml-auto"
        label={`${row.original.name} 7-day price trend`}
      />
    ),
  }),
]);

export const DEFAULT_HIDDEN_COLUMNS: Record<string, boolean> = { fdv: false };
