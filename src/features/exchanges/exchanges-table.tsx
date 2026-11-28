'use client';

import { useMemo } from 'react';

import Link from 'next/link';

import { DataTable } from '@/components/data-table/data-table';
import { createDataColumnHelper } from '@/components/data-table/features';
import { Progress } from '@/components/data/progress';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import { Badge } from '@/components/ui';
import { formatBtc, formatCompactUsd, isFiniteNumber } from '@/lib/format';
import { type Exchange } from '@/types';

const helper = createDataColumnHelper<Exchange>();

const numeric = (value: number | null) => value ?? undefined;

const usdEstimate = (value: number | undefined, rate: number | null) =>
  isFiniteNumber(value) && isFiniteNumber(rate)
    ? `≈ ${formatCompactUsd(value * rate)}`
    : null;

const createColumns = (btcUsd: number | null) =>
  helper.columns([
    helper.accessor((exchange) => numeric(exchange.trustScoreRank), {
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
            prefetch={false}
            className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {row.original.name}
          </Link>

          {row.original.hasTradingIncentive && (
            <Badge
              variant="warning"
              title="CoinGecko reports that this exchange offers trading incentives"
            >
              Incentives
            </Badge>
          )}
        </div>
      ),
    }),
    helper.accessor((exchange) => numeric(exchange.trustScore), {
      id: 'trustScore',
      header: 'Trust score',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { label: 'CoinGecko trust score (0–10)' },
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
    helper.accessor((exchange) => numeric(exchange.volume24hBtcNormalized), {
      id: 'volumeNormalized',
      header: '24h volume (normalized)',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right', label: '24h volume normalized by CoinGecko' },
      cell: ({ getValue }) => (
        <div className="flex flex-col items-end">
          <span>{formatBtc(getValue())}</span>

          <span className="text-xs text-muted-foreground">
            {usdEstimate(getValue(), btcUsd)}
          </span>
        </div>
      ),
    }),
    helper.accessor((exchange) => numeric(exchange.volume24hBtc), {
      id: 'volumeReported',
      header: '24h volume (reported)',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right', label: '24h volume as reported by the exchange' },
      cell: ({ getValue }) => formatBtc(getValue()),
    }),
    helper.accessor((exchange) => exchange.country ?? undefined, {
      id: 'country',
      header: 'Country',
      sortUndefined: 'last',
      sortFn: 'text',
      meta: { className: 'text-muted-foreground whitespace-nowrap' },
      cell: ({ getValue }) => getValue() ?? '—',
    }),
    helper.accessor((exchange) => numeric(exchange.yearEstablished), {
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

export function ExchangesTable({
  exchanges,
  btcUsd,
}: {
  exchanges: Exchange[];
  btcUsd: number | null;
}) {
  const columns = useMemo(() => createColumns(btcUsd), [btcUsd]);

  return (
    <DataTable
      data={exchanges}
      columns={columns}
      label="Exchanges ranked by CoinGecko trust score"
      getRowId={(exchange) => exchange.id}
      empty={<EmptyState title="No exchanges on this page" />}
    />
  );
}
