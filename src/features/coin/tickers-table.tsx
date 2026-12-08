'use client';

import { Store } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/data/states';
import { type MarketTicker } from '@/types';

import { TICKER_COLUMNS } from './ticker-columns';

const BY_VOLUME = [{ id: 'volume', desc: true }];
const COLLAPSED_ROWS = 10;

const CONTEXTS = {
  coin: { hidden: 'coin', noun: 'markets' },
  exchange: { hidden: 'exchangeName', noun: 'pairs' },
} as const;

// Columns hidden when CoinGecko reports nothing for any ticker in the list,
// so a column of dashes does not push the others off screen.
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
  ...Object.fromEntries(
    Object.entries(OPTIONAL_COLUMNS)
      .filter(([, read]) => tickers.every((ticker) => read(ticker) === null))
      .map(([id]) => [id, false]),
  ),
});

type TickersTableProps = {
  tickers: MarketTicker[];
  label: string;
  context: keyof typeof CONTEXTS;
};

export function TickersTable({ tickers, label, context }: TickersTableProps) {
  return (
    <DataTable
      data={tickers}
      columns={TICKER_COLUMNS}
      label={label}
      getRowId={(ticker, index) =>
        `${ticker.exchangeId}:${ticker.base}:${ticker.target}:${index}`
      }
      initialSorting={BY_VOLUME}
      initialColumnVisibility={visibilityFor(tickers, context)}
      collapsedRows={COLLAPSED_ROWS}
      rowNoun={CONTEXTS[context].noun}
      empty={<EmptyState icon={Store} title="No active markets reported" />}
    />
  );
}
