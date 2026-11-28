'use client';

import Link from 'next/link';

import { createDataColumnHelper } from '@/components/data-table/features';
import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { RelativeTime } from '@/components/data/relative-time';
import { TokenPairIcon } from '@/components/data/token-pair';
import {
  EMPTY_VALUE,
  formatCompactUsd,
  formatInteger,
  formatUsd,
} from '@/lib/format';
import { type Pool } from '@/types';

const helper = createDataColumnHelper<Pool>();

const numeric = (value: number | null) => value ?? undefined;

const changeColumn = (id: 'm5' | 'h1' | 'h6' | 'h24', header: string) =>
  helper.accessor((pool) => numeric(pool.priceChange[id]), {
    id: `change_${id}`,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: `${header} price change` },
    cell: ({ getValue }) => <PercentChange value={getValue()} />,
  });

const usdColumn = (id: 'liquidityUsd' | 'fdvUsd', header: string) =>
  helper.accessor((pool) => numeric(pool[id]), {
    id,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: header },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  });

export const POOL_COLUMNS = helper.columns([
  helper.accessor('name', {
    header: 'Pool',
    sortFn: 'text',
    enableHiding: false,
    meta: { className: 'min-w-56' },
    cell: ({ row }) => {
      const pool = row.original;
      return (
        <div className="flex items-center gap-3">
          <TokenPairIcon base={pool.baseToken} quote={pool.quoteToken} />

          <div className="flex min-w-0 flex-col">
            <Link
              href={`/dex/${pool.network.id}/${pool.address}`}
              className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {pool.baseToken.symbol}

              <span className="text-muted-foreground">
                {` / ${pool.quoteToken.symbol}`}
              </span>
            </Link>

            <span className="truncate text-xs text-muted-foreground">
              {[pool.dex.name, pool.network.name].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      );
    },
  }),
  helper.accessor((pool) => numeric(pool.priceUsd), {
    id: 'price',
    header: 'Price',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: 'Price' },
    cell: ({ getValue }) => (
      <Price value={getValue()} className="font-medium" />
    ),
  }),
  changeColumn('m5', '5m'),
  changeColumn('h1', '1h'),
  changeColumn('h6', '6h'),
  changeColumn('h24', '24h'),
  helper.accessor((pool) => numeric(pool.transactions.h24.total), {
    id: 'txns',
    header: '24h txns',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h transactions' },
    cell: ({ row, getValue }) => {
      const { buys, sells } = row.original.transactions.h24;
      const total = getValue();
      if (total === undefined) return EMPTY_VALUE;
      return (
        <div className="flex flex-col items-end">
          <span>{formatInteger(total)}</span>

          <span
            className="text-xs text-muted-foreground"
            title={`${formatInteger(buys)} buys, ${formatInteger(sells)} sells`}
          >
            <span className="text-up">{formatInteger(buys)}</span>

            {' / '}

            <span className="text-down">{formatInteger(sells)}</span>
          </span>
        </div>
      );
    },
  }),
  helper.accessor((pool) => numeric(pool.volumeUsd.h24), {
    id: 'volume',
    header: '24h volume',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h volume' },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  }),
  usdColumn('liquidityUsd', 'Liquidity'),
  usdColumn('fdvUsd', 'FDV'),
  helper.accessor(
    (pool) => (pool.createdAt ? Date.parse(pool.createdAt) : undefined),
    {
      id: 'age',
      header: 'Age',
      sortUndefined: 'last',
      invertSorting: true,
      meta: {
        align: 'right',
        label: 'Pool age',
        className: 'text-muted-foreground',
      },
      cell: ({ row }) => (
        <RelativeTime value={row.original.createdAt} variant="age" />
      ),
    },
  ),
]);
