'use client';

import { type ReactNode } from 'react';

import Link from 'next/link';

import { createDataColumnHelper } from '@/components/data-table/features';
import { EstimateTag } from '@/components/data/estimate-tag';
import { RelativeTime } from '@/components/data/relative-time';
import { TokenPairIcon } from '@/components/data/token-pair';
import {
  formatCompactUsd,
  formatDecimal,
  formatFeeTier,
  formatPercent,
  formatUsd,
} from '@/lib/format';
import { type Pool } from '@/types';

import { lpPoolHref } from './pool-links';
import { type poolEstimates } from './pool-metrics';

export type ExplorerPool = Pool & ReturnType<typeof poolEstimates>;

const helper = createDataColumnHelper<ExplorerPool>();

const numeric = (value: number | null) => value ?? undefined;

const usd = (value: number | undefined) => (
  <span title={formatUsd(value)}>{formatCompactUsd(value)}</span>
);

const estimateHeader = (label: string): (() => ReactNode) =>
  function EstimateHeader() {
    return (
      <span className="inline-flex items-center gap-1">
        {label}

        <EstimateTag />
      </span>
    );
  };

export const POOL_EXPLORER_COLUMNS = helper.columns([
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
              href={lpPoolHref(pool.network.id, pool.address)}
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
  helper.accessor((pool) => numeric(pool.feePercentage), {
    id: 'fee',
    header: 'Fee tier',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: {
      align: 'right',
      label: 'Fee tier',
      hint: 'From GeckoTerminal. Its pool lists give the fee only in the pool name, such as “WETH / USDC 0.05%”, so it is read from there. Pools whose name has no fee, or more than two tokens, show — here and in the fee estimates.',
    },
    cell: ({ getValue }) => formatFeeTier(getValue()),
  }),
  helper.accessor((pool) => numeric(pool.liquidityUsd), {
    id: 'tvl',
    header: 'TVL',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: 'Total value locked' },
    cell: ({ getValue }) => usd(getValue()),
  }),
  helper.accessor((pool) => numeric(pool.volumeUsd.h24), {
    id: 'volume',
    header: '24h volume',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h volume' },
    cell: ({ getValue }) => usd(getValue()),
  }),
  helper.accessor((pool) => numeric(pool.volumeToTvl), {
    id: 'turnover',
    header: 'Vol / TVL',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: {
      align: 'right',
      label: '24h volume to TVL',
      hint: 'Calculated: 24h volume ÷ TVL, both from GeckoTerminal.',
    },
    cell: ({ getValue }) => {
      const value = getValue();
      return value === undefined
        ? formatDecimal(value)
        : `${formatDecimal(value)}×`;
    },
  }),
  helper.accessor((pool) => numeric(pool.dailyFees), {
    id: 'fees',
    header: estimateHeader('24h fees'),
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: {
      align: 'right',
      label: 'Estimated 24h fees',
      hint: 'Estimated: 24h volume × fee tier. Some DEXes keep part of the fee, so liquidity providers can earn less.',
    },
    cell: ({ getValue }) => usd(getValue()),
  }),
  helper.accessor((pool) => numeric(pool.feeApr), {
    id: 'apr',
    header: estimateHeader('Fee APR'),
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: {
      align: 'right',
      label: 'Estimated fee APR',
      hint: 'Estimated: 24h fees × 365 ÷ TVL. Assumes the last 24 hours repeat for a year, without compounding.',
    },
    cell: ({ getValue }) => formatPercent(getValue()),
  }),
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
