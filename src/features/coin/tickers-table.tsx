'use client';

import { Store } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/data/states';
import { type MarketTicker } from '@/types';

import { TICKER_COLUMNS } from './ticker-columns';

const BY_VOLUME = [{ id: 'volume', desc: true }];

const HIDDEN_COLUMNS = {
  coin: { coin: false },
  exchange: { exchangeName: false },
} as const;

type TickersTableProps = {
  tickers: MarketTicker[];
  label: string;
  context: keyof typeof HIDDEN_COLUMNS;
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
      initialColumnVisibility={HIDDEN_COLUMNS[context]}
      empty={<EmptyState icon={Store} title="No active markets reported" />}
    />
  );
}
