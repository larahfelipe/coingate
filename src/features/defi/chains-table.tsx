'use client';

import { useMemo } from 'react';

import Link from 'next/link';

import { DataTable } from '@/components/data-table/data-table';
import { createDataColumnHelper } from '@/components/data-table/features';
import { CompactUsd } from '@/components/data/compact-usd';
import { Progress } from '@/components/data/progress';
import { formatPercent } from '@/lib/format';

export type ChainRow = {
  rank: number;
  name: string;
  tvl: number;
  tokenSymbol: string | null;
  share: number;
};

const helper = createDataColumnHelper<ChainRow>();

const COLUMNS = helper.columns([
  helper.accessor('rank', {
    header: '#',
    meta: { className: 'w-10 text-muted-foreground tabular', label: 'Rank' },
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
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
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
const getRowId = (chain: ChainRow) => chain.name;

export function ChainsTable({ chains }: { chains: ChainRow[] }) {
  const data = useMemo(() => chains, [chains]);

  return (
    <DataTable
      data={data}
      columns={COLUMNS}
      label="Chains by total value locked"
      getRowId={getRowId}
      initialSorting={BY_TVL}
      collapsedRows={8}
      rowNoun="chains"
    />
  );
}
