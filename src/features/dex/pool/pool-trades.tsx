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
import { EmptyState } from '@/components/data/states';
import { Badge, Button, Hint } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';
import { formatTokenAmount, formatUsd, shortenAddress } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type PoolTrade } from '@/types';

const REFRESH_MS = 60_000;

const helper = createDataColumnHelper<PoolTrade>();

const createColumns = (baseSymbol: string) =>
  helper.columns([
    helper.accessor((trade) => Date.parse(trade.timestamp), {
      id: 'time',
      header: 'Time',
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
};

export function PoolTrades({
  network,
  address,
  baseSymbol,
  initialTrades,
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
    refetchInterval: REFRESH_MS,
  });

  return (
    <div className="flex flex-col">
      {(trades.isError || (trades.isFetching && !trades.isPending)) && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 px-5 pb-3 text-xs text-muted-foreground"
        >
          {trades.isError ? (
            <span className="flex items-center gap-2">
              Live updates paused — GeckoTerminal did not respond.
              <Button
                variant="link"
                size="sm"
                disabled={trades.isFetching}
                className="h-auto p-0 text-xs"
                onClick={() => void trades.refetch()}
              >
                Retry
              </Button>
            </span>
          ) : (
            <span className="ml-auto inline-flex items-center gap-1.5">
              <Hint label="Refreshing trades">
                <LoaderCircle
                  className="size-3 animate-spin"
                  aria-label="Refreshing trades"
                />
              </Hint>
              Updating…
            </span>
          )}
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
    </div>
  );
}
