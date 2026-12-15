'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { Store } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { FilterInput } from '@/components/data/filter-input';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { type MarketTicker } from '@/types';

import { TICKER_COLUMNS } from './ticker-columns';

const BY_VOLUME = [{ id: 'volume', desc: true }];
const COLLAPSED_ROWS = 10;

const CONTEXTS = {
  coin: {
    hidden: 'coin',
    noun: 'markets',
    placeholder: 'Filter by exchange or pair',
  },
  exchange: {
    hidden: 'exchangeName',
    noun: 'pairs',
    placeholder: 'Filter by coin or pair',
  },
} as const;

const OPTIONAL_COLUMNS = {
  spread: (ticker: MarketTicker) => ticker.spreadPercentage,
  depthUpUsd: (ticker: MarketTicker) => ticker.depthUpUsd,
  depthDownUsd: (ticker: MarketTicker) => ticker.depthDownUsd,
  trust: (ticker: MarketTicker) => ticker.trustScore,
  updated: (ticker: MarketTicker) => ticker.lastTradedAt,
} as const;

const visibilityFor = (
  tickers: MarketTicker[],
  context: keyof typeof CONTEXTS,
) => ({
  [CONTEXTS[context].hidden]: false,
  ...(tickers.length > 0
    ? Object.fromEntries(
        Object.entries(OPTIONAL_COLUMNS)
          .filter(([, read]) =>
            tickers.every((ticker) => read(ticker) === null),
          )
          .map(([id]) => [id, false]),
      )
    : {}),
});

const getRowId = (ticker: MarketTicker, index: number) =>
  `${ticker.exchangeId}:${ticker.base}:${ticker.target}:${index}`;

type TickersTableProps = {
  tickers: MarketTicker[];
  label: string;
  context: keyof typeof CONTEXTS;
};

export function TickersTable({ tickers, label, context }: TickersTableProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const initialColumnVisibility = useMemo(
    () => visibilityFor(tickers, context),
    [tickers, context],
  );

  const visible = useMemo(() => {
    if (!deferredQuery) return tickers;
    return tickers.filter((ticker) => {
      const pair = `${ticker.base}/${ticker.target}`.toLowerCase();
      if (pair.includes(deferredQuery)) return true;
      return (
        context === 'coin' &&
        ticker.exchangeName.toLowerCase().includes(deferredQuery)
      );
    });
  }, [tickers, deferredQuery, context]);

  const showFilter = tickers.length > COLLAPSED_ROWS;

  return (
    <div className="flex flex-col gap-3">
      {showFilter && (
        <div className="flex flex-wrap items-center gap-2 px-5">
          <span
            aria-live="polite"
            className="text-xs text-muted-foreground tabular"
          >
            {deferredQuery
              ? `${visible.length} of ${tickers.length} ${CONTEXTS[context].noun}`
              : ''}
          </span>

          <FilterInput
            value={query}
            onChange={setQuery}
            label={CONTEXTS[context].placeholder}
            placeholder={CONTEXTS[context].placeholder}
            className="max-sm:w-full sm:ml-auto sm:w-64"
          />
        </div>
      )}

      <DataTable
        data={visible}
        columns={TICKER_COLUMNS}
        label={label}
        getRowId={getRowId}
        initialSorting={BY_VOLUME}
        initialColumnVisibility={initialColumnVisibility}
        collapsedRows={deferredQuery ? undefined : COLLAPSED_ROWS}
        rowNoun={CONTEXTS[context].noun}
        empty={
          deferredQuery ? (
            <EmptyState
              icon={Store}
              title={`No ${CONTEXTS[context].noun} match “${query.trim()}”`}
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
            <EmptyState icon={Store} title="No active markets reported" />
          )
        }
      />
    </div>
  );
}
