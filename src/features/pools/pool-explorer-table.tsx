'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { Droplets } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { FilterInput } from '@/components/data/filter-input';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';

import { POOL_EXPLORER_COLUMNS } from './pool-explorer-columns';
import { type ExplorerPoolRow } from './pool-metrics';

const BY_VOLUME = [{ id: 'volume', desc: true }];
const getRowId = (pool: ExplorerPoolRow) => pool.id;

const searchText = (pool: ExplorerPoolRow) =>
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

export function PoolExplorerTable({
  pools,
  label,
  emptyDescription,
  networkScoped = false,
}: {
  pools: ExplorerPoolRow[];
  label: string;
  emptyDescription: string;
  networkScoped?: boolean;
}) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const indexed = useMemo(
    () => pools.map((pool) => ({ pool, search: searchText(pool) })),
    [pools],
  );

  const visible = useMemo(() => {
    const terms = deferredQuery.split(/\s+/).filter(Boolean).slice(0, 10);
    return terms.length
      ? indexed
          .filter((entry) => terms.every((term) => entry.search.includes(term)))
          .map((entry) => entry.pool)
      : pools;
  }, [indexed, pools, deferredQuery]);

  const placeholder = networkScoped
    ? 'Filter by token or DEX'
    : 'Filter by token, DEX or network';

  return (
    <div className="flex flex-col gap-3">
      {pools.length > 0 && (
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
        columns={POOL_EXPLORER_COLUMNS}
        label={label}
        getRowId={getRowId}
        initialSorting={BY_VOLUME}
        empty={
          <EmptyState
            icon={Droplets}
            title={
              deferredQuery
                ? `No pools match “${query.trim()}”`
                : 'No pools match these filters'
            }
            description={
              deferredQuery
                ? 'This filter applies to pools loaded on this page.'
                : emptyDescription
            }
            action={
              deferredQuery ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setQuery('')}
                >
                  Clear filter
                </Button>
              ) : undefined
            }
          />
        }
      />
    </div>
  );
}
