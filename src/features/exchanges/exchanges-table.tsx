'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import Link from 'next/link';

import { DataTable } from '@/components/data-table/data-table';
import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { FilterInput } from '@/components/data/filter-input';
import { Progress } from '@/components/data/progress';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import { Badge, Button } from '@/components/ui';
import { formatBtc, formatCompactUsd, isFiniteNumber } from '@/lib/format';
import { type Exchange } from '@/types';

export type ExchangeRow = Omit<Exchange, 'url'>;

const helper = createDataColumnHelper<ExchangeRow>();

const usdEstimate = (value: number | undefined, rate: number | null) =>
  isFiniteNumber(value) && isFiniteNumber(rate)
    ? `≈ ${formatCompactUsd(value * rate)}`
    : null;

const createColumns = (btcUsd: number | null) =>
  helper.columns([
    helper.accessor((exchange) => numericValue(exchange.trustScoreRank), {
      id: 'rank',
      header: '#',
      sortUndefined: 'last',
      meta: {
        className: 'w-12 text-muted-foreground tabular',
        label: 'Trust score rank',
      },
      cell: ({ getValue }) => getValue() ?? '—',
    }),
    helper.accessor('name', {
      header: 'Exchange',
      sortFn: 'text',
      meta: { className: 'min-w-52' },
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <TokenIcon src={row.original.image} name={row.original.name} />

          <Link
            href={`/exchanges/${row.original.id}`}
            className="truncate font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {row.original.name}
          </Link>

          {row.original.hasTradingIncentive && (
            <Badge
              variant="warning"
              title="CoinGecko reports that this exchange offers trading incentives"
              className="relative z-[1]"
            >
              Incentives
            </Badge>
          )}
        </div>
      ),
    }),
    helper.accessor((exchange) => numericValue(exchange.trustScore), {
      id: 'trustScore',
      header: 'Trust score',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: {
        label: 'CoinGecko trust score (0–10)',
        hint: 'CoinGecko’s exchange trust score, from 0 to 10.',
      },
      cell: ({ getValue }) => {
        const score = getValue();
        return isFiniteNumber(score) ? (
          <div className="flex items-center gap-2">
            <Progress
              value={score * 10}
              label={`Trust score ${score} out of 10`}
              className="h-1.5 w-14"
            />

            <span className="tabular">{`${score}/10`}</span>
          </div>
        ) : (
          '—'
        );
      },
    }),
    helper.accessor((exchange) => numericValue(exchange.volume24hBtc), {
      id: 'volume',
      header: '24h volume',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: {
        align: 'right',
        label: '24h trading volume reported by CoinGecko',
      },
      cell: ({ getValue }) => {
        const estimate = usdEstimate(getValue(), btcUsd);

        return (
          <div className="flex flex-col items-end">
            <span>{formatBtc(getValue())}</span>

            {estimate && (
              <span className="text-xs text-muted-foreground">{estimate}</span>
            )}
          </div>
        );
      },
    }),
    helper.accessor((exchange) => exchange.country ?? undefined, {
      id: 'country',
      header: 'Country',
      sortUndefined: 'last',
      sortFn: 'text',
      meta: { className: 'text-muted-foreground whitespace-nowrap' },
      cell: ({ getValue }) => getValue() ?? '—',
    }),
    helper.accessor((exchange) => numericValue(exchange.yearEstablished), {
      id: 'established',
      header: 'Est.',
      sortUndefined: 'last',
      meta: {
        align: 'right',
        label: 'Year established',
        className: 'text-muted-foreground',
      },
      cell: ({ getValue }) => getValue() ?? '—',
    }),
  ]);

const getRowId = (exchange: ExchangeRow) => exchange.id;

export function ExchangesTable({
  exchanges,
  btcUsd,
}: {
  exchanges: ExchangeRow[];
  btcUsd: number | null;
}) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const columns = useMemo(() => createColumns(btcUsd), [btcUsd]);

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
          {deferredQuery && (
            <span
              aria-live="polite"
              className="text-xs text-muted-foreground tabular"
            >
              {`${visible.length} of ${exchanges.length} on this page`}
            </span>
          )}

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
