'use client';

import { useMemo } from 'react';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, LoaderCircle } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { CopyButton } from '@/components/data/copy-button';
import { Price } from '@/components/data/price';
import { RelativeTime } from '@/components/data/relative-time';
import { Section } from '@/components/data/section';
import { EmptyState } from '@/components/data/states';
import { Badge, Button } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';
import {
  formatTokenAmount,
  formatUsd,
  parseTimestamp,
  shortenAddress,
} from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { cn } from '@/lib/utils';
import { type PoolTrade } from '@/types';

const REFRESH_MS = 120_000;

const helper = createDataColumnHelper<PoolTrade>();

const createColumns = (baseSymbol: string) =>
  helper.columns([
    helper.accessor((trade) => parseTimestamp(trade.timestamp), {
      id: 'time',
      header: 'Time',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { className: 'whitespace-nowrap text-muted-foreground' },
      cell: ({ row }) => <RelativeTime value={row.original.timestamp} />,
    }),
    helper.accessor('kind', {
      header: 'Type',
      cell: ({ getValue }) => (
        <Badge variant={getValue() === 'buy' ? 'up' : 'down'}>
          {getValue() === 'buy' ? 'Buy' : 'Sell'}
        </Badge>
      ),
    }),
    helper.accessor((trade) => numericValue(trade.priceUsd), {
      id: 'price',
      header: 'Price',
      sortUndefined: 'last',
      meta: { align: 'right' },
      cell: ({ getValue }) => <Price value={getValue()} />,
    }),
    helper.accessor((trade) => numericValue(trade.baseAmount), {
      id: 'amount',
      header: `Amount (${baseSymbol})`,
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right', label: 'Amount' },
      cell: ({ getValue }) => formatTokenAmount(getValue()),
    }),
    helper.accessor((trade) => numericValue(trade.volumeUsd), {
      id: 'value',
      header: 'Value',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right' },
      cell: ({ getValue, row }) => (
        <span
          className={cn(
            'font-medium',
            row.original.kind === 'buy' ? 'text-up' : 'text-down',
          )}
        >
          {formatUsd(getValue())}
        </span>
      ),
    }),
    helper.accessor('maker', {
      header: 'Maker',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ getValue }) => (
        <span className="inline-flex items-center gap-1">
          <code title={getValue()} className="font-mono text-xs">
            {shortenAddress(getValue())}
          </code>

          <CopyButton value={getValue()} label="Copy maker address" />
        </span>
      ),
    }),
    helper.accessor('txHash', {
      header: 'Transaction',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ getValue }) => (
        <span className="inline-flex items-center gap-1">
          <code title={getValue()} className="font-mono text-xs">
            {shortenAddress(getValue())}
          </code>

          <CopyButton value={getValue()} label="Copy transaction hash" />
        </span>
      ),
    }),
  ]);

const BY_TIME = [{ id: 'time', desc: true }];
const getRowId = (trade: PoolTrade) => trade.id;

type PoolTradesProps = {
  network: string;
  address: string;
  baseSymbol: string;
  initialTrades: PoolTrade[];
  initialFetchedAt: number;
};

export function PoolTrades({
  network,
  address,
  baseSymbol,
  initialTrades,
  initialFetchedAt,
}: PoolTradesProps) {
  const columns = useMemo(() => createColumns(baseSymbol), [baseSymbol]);
  const trades = useQuery({
    queryKey: ['pool-trades', network, address],
    queryFn: ({ signal }) =>
      fetchApi<PoolTrade[]>(
        `/api/pools/${encodeURIComponent(network)}/${encodeURIComponent(address)}/trades`,
        {},
        signal,
      ),
    initialData: initialTrades,
    initialDataUpdatedAt: initialFetchedAt,
    refetchInterval: (state) =>
      state.state.status === 'error' ? false : REFRESH_MS,
  });

  return (
    <Section
      title="Latest trades"
      description={
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            Up to 50 of the most recent swaps, updated about every 2 minutes
          </span>

          {trades.isFetching && !trades.isPending && (
            <span role="status" className="inline-flex items-center gap-1">
              <LoaderCircle
                className="size-3 animate-spin"
                aria-hidden="true"
              />

              <span className="sr-only">Updating trades</span>
            </span>
          )}
        </span>
      }
      source={{
        name: 'GeckoTerminal',
        href: SOURCES.GeckoTerminal.pool(network, address),
      }}
      updatedAt={
        trades.dataUpdatedAt > 0 && !trades.isError
          ? trades.dataUpdatedAt
          : initialFetchedAt
      }
      contentClassName="p-0 pt-3"
    >
      {trades.isError && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 px-5 pb-3 text-xs text-muted-foreground"
        >
          <span>Live updates paused — GeckoTerminal did not respond.</span>

          <Button
            variant="link"
            size="sm"
            disabled={trades.isFetching}
            className="h-auto p-0 text-xs"
            onClick={() => void trades.refetch()}
          >
            Retry
          </Button>
        </div>
      )}

      <DataTable
        data={trades.data}
        columns={columns}
        label="Latest trades"
        getRowId={getRowId}
        initialSorting={BY_TIME}
        empty={
          <EmptyState
            icon={ArrowLeftRight}
            title="No trades in the last 24 hours"
          />
        }
      />
    </Section>
  );
}
