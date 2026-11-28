'use client';

import Link from 'next/link';

import { createDataColumnHelper } from '@/components/data-table/features';
import { LivePrice } from '@/components/data/live-price';
import { PercentChange } from '@/components/data/percent-change';
import { Progress } from '@/components/data/progress';
import { Sparkline } from '@/components/data/sparkline';
import { TokenIcon } from '@/components/data/token-icon';
import { WatchlistButton } from '@/features/watchlist/watchlist-button';
import {
  formatCompact,
  formatCompactUsd,
  formatPercent,
  formatUsd,
  isFiniteNumber,
} from '@/lib/format';
import { type CoinMarket } from '@/types';

const helper = createDataColumnHelper<CoinMarket>();

const numeric = (value: number | null) => value ?? undefined;

const changeColumn = (
  id: 'change1h' | 'change24h' | 'change7d',
  header: string,
) =>
  helper.accessor((coin) => numeric(coin[id]), {
    id,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: `${header} change` },
    cell: ({ getValue }) => <PercentChange value={getValue()} />,
  });

const usdColumn = (id: 'volume24h' | 'marketCap' | 'fdv', header: string) =>
  helper.accessor((coin) => numeric(coin[id]), {
    id,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: header },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  });

export const COIN_COLUMNS = helper.columns([
  helper.display({
    id: 'watchlist',
    header: () => <span className="sr-only">Watchlist</span>,
    enableHiding: false,
    meta: { className: 'w-9 pr-0 pl-2' },
    cell: ({ row }) => (
      <WatchlistButton
        id={row.original.id}
        name={row.original.name}
        className="relative z-10"
      />
    ),
  }),
  helper.accessor((coin) => numeric(coin.rank), {
    id: 'rank',
    header: '#',
    sortUndefined: 'last',
    enableHiding: false,
    meta: { className: 'w-12 text-muted-foreground tabular', label: 'Rank' },
    cell: ({ getValue }) => getValue() ?? '—',
  }),
  helper.accessor('name', {
    header: 'Coin',
    sortFn: 'text',
    enableHiding: false,
    meta: {
      className:
        'min-w-44 max-sm:sticky max-sm:left-0 max-sm:z-[1] max-sm:bg-card max-sm:group-hover/row:bg-[color-mix(in_oklab,var(--card),var(--muted)_50%)]',
      label: 'Coin',
    },
    cell: ({ row }) => (
      <div className="flex items-center gap-2.5">
        <TokenIcon src={row.original.image} name={row.original.name} />

        <Link
          href={`/coins/${row.original.id}`}
          prefetch={false}
          className="flex min-w-0 items-baseline gap-1.5 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          <span className="max-w-40 truncate font-medium">
            {row.original.name}
          </span>

          <span className="text-xs text-muted-foreground">
            {row.original.symbol}
          </span>
        </Link>
      </div>
    ),
  }),
  helper.accessor((coin) => numeric(coin.price), {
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
  helper.accessor((coin) => numeric(coin.circulatingSupply), {
    id: 'circulatingSupply',
    header: 'Circulating supply',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: 'Circulating supply' },
    cell: ({ row }) => {
      const { circulatingSupply, maxSupply, symbol } = row.original;
      const share =
        isFiniteNumber(circulatingSupply) &&
        isFiniteNumber(maxSupply) &&
        maxSupply > 0
          ? (circulatingSupply / maxSupply) * 100
          : null;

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

export const DEFAULT_HIDDEN_COLUMNS = { fdv: false } as const;
