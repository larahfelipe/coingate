'use client';

import { useCallback, useDeferredValue, useMemo, useState } from 'react';

import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import {
  type ColumnVisibilityState,
  type SortingState,
  type Updater,
  useTable,
} from '@tanstack/react-table';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { LoaderCircle } from 'lucide-react';
import {
  debounce,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs';

import {
  DataTableHeader,
  DataTableRow,
} from '@/components/data-table/data-table';
import { dataTableFeatures } from '@/components/data-table/features';
import { RelativeTime } from '@/components/data/relative-time';
import { Button, Table, TableBody } from '@/components/ui';
import { useIntersectionObserver } from '@/hooks/use-intersection-observer';
import { useWatchlist } from '@/hooks/use-watchlist';
import { fetchApi } from '@/lib/api-client';
import { openSearch } from '@/lib/search-events';
import { cn, oldestFetch } from '@/lib/utils';
import { type CoinMarket, type MarketsPage } from '@/types';

import { COIN_COLUMNS, DEFAULT_HIDDEN_COLUMNS } from './coin-columns';
import { CoinsTableEmpty } from './coins-table-empty';
import { CoinsTableToolbar, VIEWS } from './coins-table-toolbar';

const PAGE_SIZE = 100;
const REFRESH_MS = 60_000;
const MAX_REFRESHED_PAGES = 3;
const ROW_HEIGHT = 57;
const SORTABLE_COLUMNS = new Set(
  COIN_COLUMNS.flatMap((column) =>
    column.id && column.enableSorting !== false ? [column.id] : [],
  ),
);

const searchParams = {
  q: parseAsString
    .withDefault('')
    .withOptions({ limitUrlUpdates: debounce(300) }),
  view: parseAsStringLiteral(VIEWS).withDefault('all'),
  sort: parseAsString.withDefault('rank'),
  dir: parseAsStringLiteral(['asc', 'desc'] as const).withDefault('asc'),
};

const uniqueById = (pages: MarketsPage[]) => {
  const coins = new Map<string, CoinMarket>();
  for (const page of pages) {
    for (const coin of page.coins)
      if (!coins.has(coin.id)) coins.set(coin.id, coin);
  }
  return [...coins.values()];
};

const matches = (coin: CoinMarket, query: string) =>
  coin.name.toLowerCase().includes(query) ||
  coin.symbol.toLowerCase().includes(query);

const getRowId = (coin: CoinMarket) => coin.id;

type CoinsTableProps = {
  initialPage: MarketsPage;
  category?: string;
};

export function CoinsTable({ initialPage, category }: CoinsTableProps) {
  const [{ q, view, sort, dir }, setParams] = useQueryStates(searchParams, {
    history: 'replace',
    clearOnDefault: true,
  });
  const [columnVisibility, setColumnVisibility] =
    useState<ColumnVisibilityState>(DEFAULT_HIDDEN_COLUMNS);
  const watchlist = useWatchlist();
  const watchlistSet = useMemo(() => new Set(watchlist.ids), [watchlist.ids]);
  const watchlistIds = useMemo(
    () => [...watchlist.ids].sort(),
    [watchlist.ids],
  );
  const deferredQ = useDeferredValue(q);
  const query = deferredQ.trim().toLowerCase();
  const isWatchlist = view === 'watchlist';

  const markets = useInfiniteQuery({
    queryKey: ['markets', category ?? 'all'],
    queryFn: ({ pageParam, signal }) =>
      fetchApi<MarketsPage>(
        '/api/coins',
        { page: pageParam, category },
        signal,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    initialData: { pages: [initialPage], pageParams: [1] },
    initialDataUpdatedAt: initialPage.fetchedAt,
    refetchInterval: (state) =>
      !isWatchlist &&
      (state.state.data?.pages.length ?? 0) <= MAX_REFRESHED_PAGES
        ? REFRESH_MS
        : false,
  });

  const watched = useQuery({
    queryKey: ['markets', 'watchlist', watchlistIds],
    queryFn: ({ signal }) =>
      fetchApi<MarketsPage>(
        '/api/coins',
        { ids: watchlistIds.join(',') },
        signal,
      ),
    enabled: isWatchlist && watchlistIds.length > 0,
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
  });

  const source = useMemo(
    () =>
      isWatchlist
        ? watchlistIds.length
          ? (watched.data?.coins ?? []).filter((coin) =>
              watchlistSet.has(coin.id),
            )
          : []
        : uniqueById(markets.data.pages),
    [
      isWatchlist,
      markets.data.pages,
      watched.data,
      watchlistSet,
      watchlistIds.length,
    ],
  );
  const data = useMemo(
    () => (query ? source.filter((coin) => matches(coin, query)) : source),
    [source, query],
  );

  const sorting: SortingState = useMemo(
    () => [
      { id: SORTABLE_COLUMNS.has(sort) ? sort : 'rank', desc: dir === 'desc' },
    ],
    [sort, dir],
  );

  const onSortingChange = (updater: Updater<SortingState>) => {
    const [next] = typeof updater === 'function' ? updater(sorting) : updater;
    void setParams({
      sort: next?.id ?? 'rank',
      dir: next?.desc ? 'desc' : 'asc',
    });
  };

  const table = useTable({
    features: dataTableFeatures,
    columns: COIN_COLUMNS,
    data,
    getRowId,
    state: { sorting, columnVisibility },
    onSortingChange,
    onColumnVisibilityChange: setColumnVisibility,
    enableSortingRemoval: false,
  });

  const rows = table.getRowModel().rows;
  const virtualize = rows.length > PAGE_SIZE;
  const [scrollMargin, setScrollMargin] = useState(0);

  const bodyRef = useCallback(
    (node: HTMLTableSectionElement | null) => {
      if (!node || !virtualize) return;
      const update = () => {
        const next = Math.round(
          node.getBoundingClientRect().top + window.scrollY,
        );
        setScrollMargin((prev) => (prev === next ? prev : next));
      };
      update();
      const observer = new ResizeObserver(update);
      observer.observe(document.body);
      return () => observer.disconnect();
    },
    [virtualize],
  );

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    scrollMargin,
    enabled: virtualize,
  });

  const canLoadMore =
    !isWatchlist &&
    !query &&
    markets.hasNextPage &&
    !markets.isFetchingNextPage &&
    !markets.isFetchNextPageError;
  const sentinelRef = useIntersectionObserver<HTMLDivElement>({
    enabled: canLoadMore,
    rootMargin: '800px 0px',
    threshold: 0,
    onIntersect: () => void markets.fetchNextPage(),
  });

  const virtualItems = virtualize ? virtualizer.getVirtualItems() : [];
  const paddingTop = virtualize
    ? (virtualItems[0]?.start ?? scrollMargin) - scrollMargin
    : 0;
  const paddingBottom = virtualize
    ? virtualizer.getTotalSize() -
      ((virtualItems.at(-1)?.end ?? scrollMargin) - scrollMargin)
    : 0;
  const visibleRows = virtualize
    ? virtualItems.map((item) => ({ item, row: rows[item.index]! }))
    : rows.map((row) => ({ item: null, row }));
  const columnCount = table.getVisibleLeafColumns().length;
  const fetchedAt = isWatchlist
    ? (watched.data?.fetchedAt ?? null)
    : oldestFetch(markets.data.pages);
  const isRefreshing = isWatchlist
    ? watched.isFetching
    : markets.isFetching && !markets.isFetchingNextPage;

  const hideableColumns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanHide())
    .map((column) => ({
      id: column.id,
      label: column.columnDef.meta?.label ?? column.id,
      visible: column.getIsVisible(),
      toggle: (checked: boolean) => column.toggleVisibility(checked),
    }));

  return (
    <div className="flex flex-col gap-3">
      <CoinsTableToolbar
        view={view}
        onViewChange={(next) => void setParams({ view: next })}
        watchlistCount={watchlist.ids.length}
        query={q}
        onQueryChange={(next) => void setParams({ q: next })}
        columns={hideableColumns}
        columnVisibility={columnVisibility}
        onResetColumns={() => setColumnVisibility(DEFAULT_HIDDEN_COLUMNS)}
      />

      {isWatchlist && category && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>Showing your full watchlist across all categories.</span>

          <button
            type="button"
            onClick={() => void setParams({ view: 'all' })}
            className="cursor-pointer rounded-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Back to category coins
          </button>
        </p>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table
          aria-label={
            isWatchlist ? 'Watchlist' : 'Coins by market capitalization'
          }
          aria-rowcount={rows.length + 1}
        >
          <DataTableHeader table={table} className="[&_th]:bg-card" />

          <TableBody ref={bodyRef}>
            {paddingTop > 0 && (
              <tr aria-hidden="true" style={{ height: paddingTop }} />
            )}

            {visibleRows.map(({ item, row }, index) => (
              <DataTableRow
                key={row.id}
                row={row}
                table={table}
                className="relative"
                aria-rowindex={(item?.index ?? index) + 2}
                data-index={item?.index}
                ref={item ? virtualizer.measureElement : undefined}
              />
            ))}

            {paddingBottom > 0 && (
              <tr aria-hidden="true" style={{ height: paddingBottom }} />
            )}

            {rows.length === 0 && (
              <tr>
                <td colSpan={columnCount}>
                  <CoinsTableEmpty
                    isWatchlist={isWatchlist}
                    query={q.trim()}
                    watchlistSize={watchlist.ids.length}
                    isLoading={
                      isWatchlist &&
                      watched.isPending &&
                      watchlistIds.length > 0
                    }
                    isError={isWatchlist && watched.isError}
                    onClearQuery={() => void setParams({ q: '' })}
                    onBrowseAll={() => void setParams({ view: 'all' })}
                    onRetryWatchlist={() => void watched.refetch()}
                  />
                </td>
              </tr>
            )}
          </TableBody>
        </Table>
      </div>

      <div
        ref={sentinelRef}
        className="flex min-h-10 flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"
      >
        {fetchedAt !== null && (
          <p className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 rounded-full bg-up',
                isRefreshing ? 'animate-pulse' : 'opacity-70',
              )}
            />

            <span className="inline-flex gap-1">
              <span>Live from CoinGecko · updated</span>

              <RelativeTime value={fetchedAt} />
            </span>
          </p>
        )}

        {!isWatchlist && (
          <p
            aria-live="polite"
            className="flex flex-wrap items-center gap-2 sm:ml-auto"
          >
            {markets.isFetchingNextPage && (
              <LoaderCircle
                className="size-3.5 animate-spin"
                aria-hidden="true"
              />
            )}

            {markets.isFetchNextPageError ? (
              <>
                Couldn’t load more coins.
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() => void markets.fetchNextPage()}
                >
                  Retry
                </Button>
              </>
            ) : query ? (
              <>
                {`Showing ${data.length.toLocaleString('en-US')} of ${source.length.toLocaleString('en-US')} loaded coins`}

                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() => openSearch(q.trim())}
                >
                  Search all assets
                </Button>
              </>
            ) : (
              `${source.length.toLocaleString('en-US')} coins loaded${markets.hasNextPage ? '' : ' · end of list'}`
            )}
          </p>
        )}
      </div>
    </div>
  );
}
