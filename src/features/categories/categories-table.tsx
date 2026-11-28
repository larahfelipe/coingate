'use client';

import { useDeferredValue, useState } from 'react';

import Link from 'next/link';

import { DataTable } from '@/components/data-table/data-table';
import { createDataColumnHelper } from '@/components/data-table/features';
import { FilterInput } from '@/components/data/filter-input';
import { PercentChange } from '@/components/data/percent-change';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import { formatCompactUsd, formatUsd } from '@/lib/format';
import { type Category } from '@/types';

type RankedCategory = Category & { rank: number };

const helper = createDataColumnHelper<RankedCategory>();

const numeric = (value: number | null) => value ?? undefined;

const COLUMNS = helper.columns([
  helper.accessor('rank', {
    header: '#',
    meta: { className: 'w-12 text-muted-foreground tabular' },
  }),
  helper.accessor('name', {
    header: 'Category',
    sortFn: 'text',
    meta: { className: 'min-w-52' },
    cell: ({ row }) => (
      <Link
        href={`/coins?category=${encodeURIComponent(row.original.id)}`}
        prefetch={false}
        className="font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        {row.original.name}
      </Link>
    ),
  }),
  helper.display({
    id: 'top',
    header: 'Top coins',
    meta: { label: 'Top coins' },
    cell: ({ row }) =>
      row.original.topCoinImages.length ? (
        <span className="flex -space-x-1.5" aria-hidden="true">
          {row.original.topCoinImages.map((src) => (
            <TokenIcon
              key={src}
              src={src}
              name=""
              size={20}
              className="ring-2 ring-card"
            />
          ))}
        </span>
      ) : null,
  }),
  helper.accessor((category) => numeric(category.change24h), {
    id: 'change24h',
    header: '24h',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h market cap change' },
    cell: ({ getValue }) => <PercentChange value={getValue()} />,
  }),
  helper.accessor((category) => numeric(category.marketCap), {
    id: 'marketCap',
    header: 'Market cap',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right' },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  }),
  helper.accessor((category) => numeric(category.volume24h), {
    id: 'volume24h',
    header: '24h volume',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right' },
    cell: ({ getValue }) => (
      <span title={formatUsd(getValue())}>{formatCompactUsd(getValue())}</span>
    ),
  }),
]);

const BY_MARKET_CAP = [{ id: 'marketCap', desc: true }];
const SEARCH_COLUMNS = ['name'];

export function CategoriesTable({ categories }: { categories: Category[] }) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim());
  const ranked = categories.map((category, index) => ({
    ...category,
    rank: index + 1,
  }));

  return (
    <div className="flex flex-col gap-3">
      <FilterInput
        value={query}
        onChange={setQuery}
        label="Filter categories by name"
        placeholder="Filter categories"
        className="sm:ml-auto sm:w-64"
      />

      <div className="overflow-hidden rounded-xl border bg-card">
        <DataTable
          data={ranked}
          columns={COLUMNS}
          label="Crypto categories by market cap"
          getRowId={(category) => category.id}
          initialSorting={BY_MARKET_CAP}
          globalFilter={deferredQuery}
          searchColumns={SEARCH_COLUMNS}
          empty={
            <EmptyState title={`No categories match “${deferredQuery}”`} />
          }
        />
      </div>
    </div>
  );
}
