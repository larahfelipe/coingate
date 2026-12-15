'use client';

import { type ReactNode } from 'react';

import Link from 'next/link';

import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { CompactUsd } from '@/components/data/compact-usd';
import { EstimateTag } from '@/components/data/estimate-tag';
import { RelativeTime } from '@/components/data/relative-time';
import { TokenPairIcon } from '@/components/data/token-pair';
import { type PoolTokenSummary } from '@/features/dex/pool-columns';
import {
  EMPTY_VALUE,
  formatCompact,
  formatDecimal,
  formatFeeTier,
  formatPercent,
  parseTimestamp,
} from '@/lib/format';
import { type Pool } from '@/types';

import { lpPoolHref } from './pool-links';
import { poolEstimates } from './pool-metrics';

export type ExplorerPoolRow = {
  id: string;
  address: string;
  name: string;
  network: { id: string; name: string };
  dexName: string;
  baseToken: PoolTokenSummary;
  quoteToken: PoolTokenSummary;
  feePercentage: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  createdAt: string | null;
  dailyFees: number | null;
  feeApr: number | null;
  volumeToTvl: number | null;
};

export const toExplorerPoolRow = (pool: Pool): ExplorerPoolRow => ({
  id: pool.id,
  address: pool.address,
  name: pool.name,
  network: pool.network,
  dexName: pool.dex.name,
  baseToken: {
    name: pool.baseToken.name,
    symbol: pool.baseToken.symbol,
    image: pool.baseToken.image,
  },
  quoteToken: {
    name: pool.quoteToken.name,
    symbol: pool.quoteToken.symbol,
    image: pool.quoteToken.image,
  },
  feePercentage: pool.feePercentage,
  liquidityUsd: pool.liquidityUsd,
  volume24hUsd: pool.volumeUsd.h24,
  createdAt: pool.createdAt,
  ...poolEstimates(pool),
});

const helper = createDataColumnHelper<ExplorerPoolRow>();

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
    meta: { className: 'min-w-48 sm:min-w-56' },
    cell: ({ row }) => {
      const pool = row.original;
      return (
        <div className="flex items-center gap-3">
          <TokenPairIcon base={pool.baseToken} quote={pool.quoteToken} />

          <div className="flex max-w-44 min-w-0 flex-col sm:max-w-64">
            <Link
              href={lpPoolHref(pool.network.id, pool.address)}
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
  helper.accessor((pool) => numericValue(pool.feePercentage), {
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
  helper.accessor((pool) => numericValue(pool.liquidityUsd), {
    id: 'tvl',
    header: 'TVL',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: 'Total value locked' },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  }),
  helper.accessor((pool) => numericValue(pool.volume24hUsd), {
    id: 'volume',
    header: '24h volume',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h volume' },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  }),
  helper.accessor((pool) => numericValue(pool.volumeToTvl), {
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
      if (value === undefined) return EMPTY_VALUE;
      return value >= 10_000
        ? `${formatCompact(value)}×`
        : `${formatDecimal(value)}×`;
    },
  }),
  helper.accessor((pool) => numericValue(pool.dailyFees), {
    id: 'fees',
    header: estimateHeader('24h fees'),
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: {
      align: 'right',
      label: 'Estimated 24h fees',
      hint: 'Estimated: 24h volume × fee tier. Some DEXes keep part of the fee, so liquidity providers can earn less.',
    },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  }),
  helper.accessor((pool) => numericValue(pool.feeApr), {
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
