'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import Link from 'next/link';

import { DataTable } from '@/components/data-table/data-table';
import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { CompactUsd } from '@/components/data/compact-usd';
import { FilterInput } from '@/components/data/filter-input';
import { PercentChange } from '@/components/data/percent-change';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import { Button } from '@/components/ui';
import { type Category } from '@/types';

type RankedCategory = Category & { rank: number };

const helper = createDataColumnHelper<RankedCategory>();

const COLUMNS = helper.columns([
  helper.accessor('rank', {
    header: '#',
    meta: { className: 'w-12 text-muted-foreground tabular', label: 'Rank' },
  }),
  helper.accessor('name', {
    header: 'Category',
    sortFn: 'text',
    meta: { className: 'min-w-44 sm:min-w-52' },
    cell: ({ row }) => (
      <Link
        href={`/coins?category=${encodeURIComponent(row.original.id)}`}
        prefetch={false}
        title={row.original.name}
        className="block max-w-52 truncate font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset sm:max-w-72"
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
          {row.original.topCoinImages.map((src, index) => (
            <TokenIcon
              key={`${src}:${index}`}
              src={src}
              name=""
              size={20}
              className="ring-2 ring-card"
            />
          ))}
        </span>
      ) : null,
  }),
  helper.accessor((category) => numericValue(category.change24h), {
    id: 'change24h',
    header: '24h',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right', label: '24h market cap change' },
    cell: ({ getValue }) => <PercentChange value={getValue()} />,
  }),
  helper.accessor((category) => numericValue(category.marketCap), {
    id: 'marketCap',
    header: 'Market cap',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right' },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  }),
  helper.accessor((category) => numericValue(category.volume24h), {
    id: 'volume24h',
    header: '24h volume',
    sortUndefined: 'last',
    sortDescFirst: true,
    meta: { align: 'right' },
    cell: ({ getValue }) => <CompactUsd value={getValue()} />,
  }),
]);

const BY_MARKET_CAP = [{ id: 'marketCap', desc: true }];
const getRowId = (category: RankedCategory) => category.id;

export function CategoriesTable({ categories }: { categories: Category[] }) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const ranked = useMemo(
    () =>
      [...categories]
        .sort(
          (a, b) =>
            (b.marketCap ?? Number.NEGATIVE_INFINITY) -
            (a.marketCap ?? Number.NEGATIVE_INFINITY),
        )
        .map((category, index) => ({
          ...category,
          rank: index + 1,
        })),
    [categories],
  );

  const visible = useMemo(
    () =>
      deferredQuery
        ? ranked.filter((category) =>
            category.name.toLowerCase().includes(deferredQuery),
          )
        : ranked,
    [ranked, deferredQuery],
  );

  return (
    <div className="flex flex-col gap-3">
      {ranked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-5">
          <span
            aria-live="polite"
            className="text-xs text-muted-foreground tabular"
          >
            {deferredQuery
              ? `${visible.length.toLocaleString('en-US')} of ${ranked.length.toLocaleString('en-US')} categories`
              : ''}
          </span>

          <FilterInput
            value={query}
            onChange={setQuery}
            label="Filter categories by name"
            placeholder="Filter categories"
            className="max-sm:w-full sm:ml-auto sm:w-64"
          />
        </div>
      )}

      <DataTable
        data={visible}
        columns={COLUMNS}
        label="Crypto categories by market cap"
        getRowId={getRowId}
        initialSorting={BY_MARKET_CAP}
        collapsedRows={deferredQuery ? undefined : 50}
        rowNoun="categories"
        empty={
          deferredQuery ? (
            <EmptyState
              title={`No categories match “${query.trim()}”`}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setQuery('')}
                >
                  Clear filter
                </Button>
              }
            />
          ) : (
            <EmptyState title="No categories reported" />
          )
        }
      />
    </div>
  );
}
