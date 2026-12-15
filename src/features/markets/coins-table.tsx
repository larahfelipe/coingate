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
import { Table, TableBody } from '@/components/ui';
import { useIntersectionObserver } from '@/hooks/use-intersection-observer';
import { useWatchlist } from '@/hooks/use-watchlist';
import { fetchApi } from '@/lib/api-client';
import { oldestFetch } from '@/lib/utils';
import { type CoinMarket, type MarketsPage } from '@/types';

import {
  COIN_COLUMNS,
  DEFAULT_HIDDEN_COLUMNS,
  SORTABLE_COIN_COLUMNS,
} from './coin-columns';
import { CoinsTableEmpty } from './coins-table-empty';
import { CoinsTableFooter } from './coins-table-footer';
import { CoinsTableToolbar, VIEWS } from './coins-table-toolbar';

const PAGE_SIZE = 100;
const REFRESH_MS = 60_000;
const MAX_REFRESHED_PAGES = 3;
const ROW_HEIGHT = 53;
const COLUMNS_STORAGE_KEY = 'coingate:coins:columns';

const searchParams = {
  q: parseAsString
    .withDefault('')
    .withOptions({ limitUrlUpdates: debounce(300) }),
  view: parseAsStringLiteral(VIEWS).withDefault('all'),
  sort: parseAsStringLiteral(SORTABLE_COIN_COLUMNS).withDefault('rank'),
  dir: parseAsStringLiteral(['asc', 'desc'] as const).withDefault('asc'),
};

const readStoredColumns = (): ColumnVisibilityState => {
  if (typeof window === 'undefined') return DEFAULT_HIDDEN_COLUMNS;
  try {
    const raw = localStorage.getItem(COLUMNS_STORAGE_KEY);
    if (!raw) return DEFAULT_HIDDEN_COLUMNS;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_HIDDEN_COLUMNS;
    }
    const next: ColumnVisibilityState = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'boolean') next[key] = value;
    }
    return next;
  } catch {
    return DEFAULT_HIDDEN_COLUMNS;
  }
};

const persistColumns = (visibility: ColumnVisibilityState) => {
  try {
    localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibility));
  } catch {
    // Ignore storage quota / private-mode write errors.
  }
};

const uniqueById = (pages: MarketsPage[]) => {
  const coins = new Map<string, CoinMarket>();
  for (const page of pages) {
    for (const coin of page.coins) {
      if (!coins.has(coin.id)) coins.set(coin.id, coin);
    }
  }
  return [...coins.values()];
};

const matches = (coin: CoinMarket, query: string) =>
  coin.name.toLowerCase().includes(query) ||
  coin.symbol.toLowerCase().includes(query);

const getRowId = (coin: CoinMarket) => coin.id;
const estimateRowHeight = () => ROW_HEIGHT;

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
    useState<ColumnVisibilityState>(readStoredColumns);

  const updateColumns = useCallback(
    (updater: Updater<ColumnVisibilityState>) => {
      setColumnVisibility((current) => {
        const next = typeof updater === 'function' ? updater(current) : updater;
        persistColumns(next);
        return next;
      });
    },
    [],
  );

  const watchlist = useWatchlist();
  const watchlistSet = useMemo(() => new Set(watchlist.ids), [watchlist.ids]);
  const sortedWatchlistIds = useMemo(
    () => [...watchlist.ids].sort(),
    [watchlist.ids],
  );

  // Avoid triggering an upstream API call when removing coins from the
  // watchlist — only expand the fetched ID set when a coin is newly added.
  const [watchlistQueryIds, setWatchlistQueryIds] =
    useState<readonly string[]>(sortedWatchlistIds);
  const fetchedIdsSet = useMemo(
    () => new Set(watchlistQueryIds),
    [watchlistQueryIds],
  );
  if (
    (sortedWatchlistIds.length === 0 && watchlistQueryIds.length > 0) ||
    sortedWatchlistIds.some((id) => !fetchedIdsSet.has(id))
  ) {
    setWatchlistQueryIds(sortedWatchlistIds);
  }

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
    refetchInterval: (state) => {
      if (isWatchlist || state.state.status === 'error') return false;
      return (state.state.data?.pages.length ?? 0) <= MAX_REFRESHED_PAGES
        ? REFRESH_MS
        : false;
    },
  });

  const watched = useQuery({
    queryKey: ['markets', 'watchlist', watchlistQueryIds],
    queryFn: ({ signal }) =>
      fetchApi<MarketsPage>(
        '/api/coins',
        { ids: watchlistQueryIds.join(',') },
        signal,
      ),
    enabled: isWatchlist && watchlistQueryIds.length > 0,
    refetchInterval: (state) =>
      state.state.status === 'error' ? false : REFRESH_MS,
    placeholderData: keepPreviousData,
  });

  const source = useMemo(
    () =>
      isWatchlist
        ? sortedWatchlistIds.length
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
      sortedWatchlistIds.length,
    ],
  );

  const data = useMemo(
    () => (query ? source.filter((coin) => matches(coin, query)) : source),
    [source, query],
  );

  const sorting: SortingState = useMemo(
    () => [{ id: sort, desc: dir === 'desc' }],
    [sort, dir],
  );

  const onSortingChange = useCallback(
    (updater: Updater<SortingState>) => {
      const [next] = typeof updater === 'function' ? updater(sorting) : updater;
      const nextSort =
        next && (SORTABLE_COIN_COLUMNS as readonly string[]).includes(next.id)
          ? (next.id as (typeof SORTABLE_COIN_COLUMNS)[number])
          : 'rank';
      void setParams({
        sort: nextSort,
        dir: next?.desc ? 'desc' : 'asc',
      });
    },
    [sorting, setParams],
  );

  const table = useTable({
    features: dataTableFeatures,
    columns: COIN_COLUMNS,
    data,
    getRowId,
    state: { sorting, columnVisibility },
    onSortingChange,
    onColumnVisibilityChange: updateColumns,
    enableMultiSort: false,
    enableSortingRemoval: false,
  });

  const rows = table.getRowModel().rows;
  const virtualize = rows.length > PAGE_SIZE;
  const [scrollMargin, setScrollMargin] = useState(0);

  // Measure scrollMargin eagerly so transitioning from 100 -> 200 rows does
  // not render a frame with scrollMargin === 0 and jump the viewport.
  const bodyRef = useCallback((node: HTMLTableSectionElement | null) => {
    if (!node) return;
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
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: estimateRowHeight,
    overscan: 12,
    scrollMargin,
    enabled: virtualize,
  });

  const isRankSorted = sort === 'rank';
  const canAutoLoadMore =
    !isWatchlist &&
    !query &&
    isRankSorted &&
    markets.hasNextPage &&
    !markets.isFetchingNextPage &&
    !markets.isFetchNextPageError;

  const sentinelRef = useIntersectionObserver<HTMLDivElement>({
    enabled: canAutoLoadMore,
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
    ? sortedWatchlistIds.length > 0
      ? (watched.data?.fetchedAt ?? null)
      : null
    : oldestFetch(markets.data.pages);
  const isRefreshing = isWatchlist
    ? watched.isFetching
    : markets.isFetching && !markets.isFetchingNextPage;
  const isRefreshPaused =
    !isWatchlist && markets.data.pages.length > MAX_REFRESHED_PAGES;
  const isRefreshError = isWatchlist ? watched.isError : markets.isError;

  const hideableColumns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanHide())
    .map((column) => ({
      id: column.id,
      label: column.columnDef.meta?.label ?? column.id,
      visible: column.getIsVisible(),
      toggle: (checked: boolean) => column.toggleVisibility(checked),
    }));

  const resetColumns = useCallback(
    () => updateColumns(DEFAULT_HIDDEN_COLUMNS),
    [updateColumns],
  );

  return (
    <div className="flex flex-col gap-3">
      <CoinsTableToolbar
        view={view}
        onViewChange={(next) => void setParams({ view: next })}
        watchlistCount={watchlist.ids.length}
        query={q}
        onQueryChange={(next) => void setParams({ q: next })}
        columns={hideableColumns}
        onResetColumns={resetColumns}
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

          {rows.length > 0 && (
            <TableBody ref={bodyRef}>
              {paddingTop > 0 && (
                <tr aria-hidden="true">
                  <td
                    colSpan={columnCount}
                    className="border-0 p-0"
                    style={{ height: paddingTop }}
                  />
                </tr>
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
                <tr aria-hidden="true">
                  <td
                    colSpan={columnCount}
                    className="border-0 p-0"
                    style={{ height: paddingBottom }}
                  />
                </tr>
              )}
            </TableBody>
          )}
        </Table>

        {rows.length === 0 && (
          <div className="border-t">
            <CoinsTableEmpty
              isWatchlist={isWatchlist}
              query={q.trim()}
              watchlistSize={watchlist.ids.length}
              isLoading={
                isWatchlist &&
                watched.isPending &&
                sortedWatchlistIds.length > 0
              }
              isError={isWatchlist && watched.isError}
              onClearQuery={() => void setParams({ q: '' })}
              onBrowseAll={() => void setParams({ view: 'all' })}
              onRetryWatchlist={() => void watched.refetch()}
            />
          </div>
        )}
      </div>

      <CoinsTableFooter
        sentinelRef={sentinelRef}
        fetchedAt={fetchedAt}
        isWatchlist={isWatchlist}
        isRefreshing={isRefreshing}
        isRefreshPaused={isRefreshPaused}
        isRefreshError={isRefreshError}
        onRefresh={() =>
          void (isWatchlist ? watched.refetch() : markets.refetch())
        }
        query={query}
        rawQuery={q.trim()}
        matchCount={data.length}
        loadedCount={source.length}
        hasNextPage={markets.hasNextPage}
        isFetchingNextPage={markets.isFetchingNextPage}
        isFetchNextPageError={markets.isFetchNextPageError}
        manualLoadMore={!isRankSorted}
        onLoadMore={() => void markets.fetchNextPage()}
      />
    </div>
  );
}
