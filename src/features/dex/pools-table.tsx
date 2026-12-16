'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import {
  type ColumnVisibilityState,
  type SortingState,
} from '@tanstack/react-table';
import { Droplets } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { FilterInput } from '@/components/data/filter-input';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';

import { POOL_COLUMNS } from './pool-columns';
import { type PoolListRow } from './pool-row';

type PoolsTableProps = {
  pools: PoolListRow[];
  label: string;
  compact?: boolean;
  networkScoped?: boolean;
  initialSorting?: SortingState;
  emptyTitle?: string;
};

const COMPACT_HIDDEN: ColumnVisibilityState = {
  change_h6: false,
  fdvUsd: false,
};
const DEFAULT_VISIBLE: ColumnVisibilityState = {};
const getRowId = (pool: PoolListRow) => pool.id;

const searchText = (pool: PoolListRow) =>
  [
    pool.baseToken.symbol,
    pool.baseToken.name,
    pool.quoteToken.symbol,
    pool.quoteToken.name,
    pool.dexName,
    pool.network.name,
  ]
    .join(' ')
    .toLowerCase();

export function PoolsTable({
  pools,
  label,
  compact = false,
  networkScoped = false,
  initialSorting,
  emptyTitle = 'No pools found',
}: PoolsTableProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const indexed = useMemo(
    () => pools.map((pool) => ({ pool, search: searchText(pool) })),
    [pools],
  );

  const visible = useMemo(() => {
    if (compact || !deferredQuery) return pools;
    const terms = deferredQuery.split(/\s+/).filter(Boolean).slice(0, 10);
    return indexed
      .filter((entry) => terms.every((term) => entry.search.includes(term)))
      .map((entry) => entry.pool);
  }, [compact, pools, indexed, deferredQuery]);

  const placeholder = networkScoped
    ? 'Filter by token or DEX'
    : 'Filter by token, DEX or network';

  return (
    <div className="flex flex-col gap-3">
      {!compact && pools.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-5">
          <span
            aria-live="polite"
            className="text-xs text-muted-foreground tabular"
          >
            {deferredQuery ? `${visible.length} of ${pools.length} pools` : ''}
          </span>

          <FilterInput
            value={query}
            onChange={setQuery}
            label={placeholder}
            placeholder={placeholder}
            className="max-sm:w-full sm:ml-auto sm:w-72"
          />
        </div>
      )}

      <DataTable
        data={visible}
        columns={POOL_COLUMNS}
        label={label}
        getRowId={getRowId}
        initialSorting={initialSorting}
        initialColumnVisibility={compact ? COMPACT_HIDDEN : DEFAULT_VISIBLE}
        collapsedRows={compact ? 8 : undefined}
        rowNoun="pools"
        empty={
          deferredQuery ? (
            <EmptyState
              icon={Droplets}
              title={`No pools match “${query.trim()}”`}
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
            <EmptyState icon={Droplets} title={emptyTitle} />
          )
        }
      />
    </div>
  );
}
