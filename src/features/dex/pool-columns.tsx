'use client';

import Link from 'next/link';

import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { CompactUsd } from '@/components/data/compact-usd';
import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { RelativeTime } from '@/components/data/relative-time';
import { TokenPairIcon } from '@/components/data/token-pair';
import { EMPTY_VALUE, formatInteger, parseTimestamp } from '@/lib/format';
import { dexPoolHref } from '@/lib/routes';

import { type PoolListRow } from './pool-row';

const helper = createDataColumnHelper<PoolListRow>();

const changeColumn = (id: 'h1' | 'h6' | 'h24', header: string) =>
  helper.accessor((pool) => numericValue(pool.priceChange[id]), {
    id: `change_${id}`,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: `${header} price change` },
    cell: ({ getValue }) => <PercentChange value={getValue()} />,
  });

const usdColumn = (id: 'liquidityUsd' | 'fdvUsd', header: string) =>
  helper.accessor((pool) => numericValue(pool[id]), {
    id,
    header,
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: header },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  });

export const POOL_COLUMNS = helper.columns([
  helper.accessor('name', {
    header: 'Pool',
    sortFn: 'text',
    enableHiding: false,
    meta: { className: 'min-w-48 sm:min-w-56' },
    cell: ({ row }) => {
      const pool = row.original;
      return (
        <div className="flex items-center gap-3">
          <TokenPairIcon base={pool.baseToken} quote={pool.quoteToken} />

          <div className="flex max-w-44 min-w-0 flex-col sm:max-w-64">
            <Link
              href={dexPoolHref(pool.network.id, pool.address)}
              prefetch={false}
              className="truncate font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {pool.baseToken.symbol}

              <span className="text-muted-foreground">
                {` / ${pool.quoteToken.symbol}`}
              </span>
            </Link>

            <span className="truncate text-xs text-muted-foreground">
              {[pool.dexName, pool.network.name].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      );
    },
  }),
  helper.accessor((pool) => numericValue(pool.priceUsd), {
    id: 'price',
    header: 'Price',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: 'Price' },
    cell: ({ getValue }) => (
      <Price value={getValue()} className="font-medium" />
    ),
  }),
  changeColumn('h1', '1h'),
  changeColumn('h6', '6h'),
  changeColumn('h24', '24h'),
  helper.accessor((pool) => numericValue(pool.txns24h.total), {
    id: 'txns',
    header: '24h txns',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h transactions' },
    cell: ({ row, getValue }) => {
      const { buys, sells } = row.original.txns24h;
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
  helper.accessor((pool) => numericValue(pool.volume24hUsd), {
    id: 'volume',
    header: '24h volume',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h volume' },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  }),
  usdColumn('liquidityUsd', 'Liquidity'),
  usdColumn('fdvUsd', 'FDV'),
  helper.accessor((pool) => parseTimestamp(pool.createdAt), {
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
  }),
]);
