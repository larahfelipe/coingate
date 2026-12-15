'use client';

import Link from 'next/link';

import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { Progress } from '@/components/data/progress';
import { TokenIcon } from '@/components/data/token-icon';
import { Badge, Hint } from '@/components/ui';
import { formatBtc, formatCompactUsd, isFiniteNumber } from '@/lib/format';
import { exchangeHref } from '@/lib/routes';
import { type Exchange } from '@/types';

const helper = createDataColumnHelper<Exchange>();

export const btcUsdEstimate = (
  value: number | null | undefined,
  rate: number | null,
) =>
  isFiniteNumber(value) && isFiniteNumber(rate)
    ? `≈ ${formatCompactUsd(value * rate)}`
    : null;

export const createExchangeColumns = (btcUsd: number | null) =>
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
      meta: { className: 'min-w-44 sm:min-w-52' },
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <TokenIcon src={row.original.image} name={row.original.name} />

          <Link
            href={exchangeHref(row.original.id)}
            prefetch={false}
            title={row.original.name}
            className="max-w-44 truncate font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset sm:max-w-60"
          >
            {row.original.name}
          </Link>

          {row.original.hasTradingIncentive && (
            <Hint label="CoinGecko reports that this exchange offers trading incentives">
              <Badge variant="warning" tabIndex={0} className="relative z-[1]">
                Incentives
              </Badge>
            </Hint>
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
        const estimate = btcUsdEstimate(getValue(), btcUsd);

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
    helper.accessor(
      (exchange) =>
        isFiniteNumber(exchange.yearEstablished) && exchange.yearEstablished > 0
          ? exchange.yearEstablished
          : undefined,
      {
        id: 'established',
        header: 'Est.',
        sortUndefined: 'last',
        meta: {
          align: 'right',
          label: 'Year established',
          className: 'text-muted-foreground',
        },
        cell: ({ getValue }) => getValue() ?? '—',
      },
    ),
  ]);
