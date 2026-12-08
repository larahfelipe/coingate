'use client';

import Link from 'next/link';

import { DataTable } from '@/components/data-table/data-table';
import { createDataColumnHelper } from '@/components/data-table/features';
import { Progress } from '@/components/data/progress';
import { formatCompactUsd, formatPercent, formatUsd } from '@/lib/format';
import { type ChainTvl } from '@/types';

type RankedChain = ChainTvl & { rank: number };

const helper = createDataColumnHelper<RankedChain>();

const COLUMNS = helper.columns([
  helper.accessor('rank', {
    header: '#',
    meta: { className: 'w-10 text-muted-foreground tabular' },
  }),
  helper.accessor('name', {
    header: 'Chain',
    sortFn: 'text',
    meta: { className: 'min-w-28 whitespace-normal' },
    cell: ({ row }) => (
      <Link
        href={`/defi?chain=${encodeURIComponent(row.original.name)}`}
        scroll={false}
        className="font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        {row.original.name}

        {row.original.tokenSymbol && (
          <span className="ml-1.5 inline-block text-xs font-normal text-muted-foreground">
            {row.original.tokenSymbol}
          </span>
        )}
      </Link>
    ),
  }),
  helper.accessor('tvl', {
    header: 'TVL',
    sortDescFirst: true,
    meta: { align: 'right' },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  }),
  helper.accessor('share', {
    header: 'Share',
    sortDescFirst: true,
    meta: {
      align: 'right',
      label: 'Share of the sum of all chains’ TVL',
      hint: 'Calculated: this chain’s current TVL ÷ the sum of all chains’ current TVL on DefiLlama.',
    },
    cell: ({ getValue }) => (
      <div className="ml-auto flex w-28 items-center justify-end gap-2">
        <Progress
          value={getValue()}
          label={`${formatPercent(getValue())} of total TVL`}
          className="h-1.5 w-12"
        />

        <span className="w-14 text-right">{formatPercent(getValue())}</span>
      </div>
    ),
  }),
]);

const BY_TVL = [{ id: 'tvl', desc: true }];
const VISIBLE_CHAINS = 30;

export function ChainsTable({ chains }: { chains: ChainTvl[] }) {
  const ranked = chains
    .slice(0, VISIBLE_CHAINS)
    .map((chain, index) => ({ ...chain, rank: index + 1 }));

  return (
    <DataTable
      data={ranked}
      columns={COLUMNS}
      label="Chains by total value locked"
      getRowId={(chain) => chain.name}
      initialSorting={BY_TVL}
    />
  );
}
