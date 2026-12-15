'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { DataTable } from '@/components/data-table/data-table';
import { FilterInput } from '@/components/data/filter-input';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { type Exchange } from '@/types';

import { createExchangeColumns } from './exchange-columns';

const getRowId = (exchange: Exchange) => exchange.id;

export function ExchangesTable({
  exchanges,
  btcUsd,
}: {
  exchanges: Exchange[];
  btcUsd: number | null;
}) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const columns = useMemo(() => createExchangeColumns(btcUsd), [btcUsd]);

  const visible = useMemo(
    () =>
      deferredQuery
        ? exchanges.filter(
            (exchange) =>
              exchange.name.toLowerCase().includes(deferredQuery) ||
              (exchange.country?.toLowerCase().includes(deferredQuery) ??
                false),
          )
        : exchanges,
    [exchanges, deferredQuery],
  );

  return (
    <div className="flex flex-col gap-3">
      {exchanges.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-5">
          <span
            aria-live="polite"
            className="text-xs text-muted-foreground tabular"
          >
            {deferredQuery
              ? `${visible.length} of ${exchanges.length} on this page`
              : ''}
          </span>

          <FilterInput
            value={query}
            onChange={setQuery}
            label="Filter exchanges on this page by name or country"
            placeholder="Filter exchanges or country"
            className="max-sm:w-full sm:ml-auto sm:w-64"
          />
        </div>
      )}

      <DataTable
        data={visible}
        columns={columns}
        label="Exchanges ranked by CoinGecko trust score"
        getRowId={getRowId}
        empty={
          deferredQuery ? (
            <EmptyState
              title={`No exchanges on this page match “${query.trim()}”`}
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
            <EmptyState title="No exchanges on this page" />
          )
        }
      />
    </div>
  );
}
