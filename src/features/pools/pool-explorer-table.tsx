'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { Droplets } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { FilterInput } from '@/components/data/filter-input';
import { EmptyState } from '@/components/data/states';
import { type Pool } from '@/types';

import {
  type ExplorerPool,
  POOL_EXPLORER_COLUMNS,
} from './pool-explorer-columns';
import { poolEstimates } from './pool-metrics';

const BY_VOLUME = [{ id: 'volume', desc: true }];

const searchText = (pool: Pool) =>
  [
    pool.baseToken.symbol,
    pool.baseToken.name,
    pool.quoteToken.symbol,
    pool.quoteToken.name,
    pool.dex.name,
    pool.network.name,
  ]
    .join(' ')
    .toLowerCase();

export function PoolExplorerTable({
  pools,
  label,
  emptyDescription,
}: {
  pools: Pool[];
  label: string;
  emptyDescription: string;
}) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const rows = useMemo(
    () =>
      pools.map((pool): ExplorerPool & { search: string } => ({
        ...pool,
        ...poolEstimates(pool),
        search: searchText(pool),
      })),
    [pools],
  );

  const visible = useMemo(() => {
    const terms = deferredQuery.split(/\s+/).filter(Boolean);
    return terms.length
      ? rows.filter((row) => terms.every((term) => row.search.includes(term)))
      : rows;
  }, [rows, deferredQuery]);

  return (
    <div className="flex flex-col gap-3">
      <div className="px-5">
        <FilterInput
          value={query}
          onChange={setQuery}
          label="Filter pools by token, DEX or network"
          placeholder="Filter by token, DEX or network"
          className="sm:w-80"
        />
      </div>

      <DataTable
        data={visible}
        columns={POOL_EXPLORER_COLUMNS}
        label={label}
        getRowId={(pool) => pool.id}
        initialSorting={BY_VOLUME}
        empty={
          <EmptyState
            icon={Droplets}
            title={
              deferredQuery
                ? `No pools match “${deferredQuery}”`
                : 'No pools match these filters'
            }
            description={deferredQuery ? undefined : emptyDescription}
          />
        }
      />
    </div>
  );
}
