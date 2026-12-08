'use client';

import { useCallback, useMemo, useState } from 'react';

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
import { Columns3, LoaderCircle, Search, Star } from 'lucide-react';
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
import { EmptyState } from '@/components/data/states';
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Hint,
  Input,
  Table,
  TableBody,
} from '@/components/ui';
import { useIntersectionObserver } from '@/hooks/use-intersection-observer';
import { useWatchlist } from '@/hooks/use-watchlist';
import { fetchApi } from '@/lib/api-client';
import { openSearch } from '@/lib/search-events';
import { cn, oldestFetch } from '@/lib/utils';
import { type CoinMarket, type MarketsPage } from '@/types';

import { COIN_COLUMNS, DEFAULT_HIDDEN_COLUMNS } from './coin-columns';

const PAGE_SIZE = 100;
const REFRESH_MS = 60_000;
const MAX_REFRESHED_PAGES = 3;
const ROW_HEIGHT = 57;
const VIEWS = ['all', 'watchlist'] as const;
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
  const watchlistIds = useMemo(
    () => [...watchlist.ids].sort(),
    [watchlist.ids],
  );
  const query = q.trim().toLowerCase();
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
              watchlist.ids.includes(coin.id),
            )
          : []
        : uniqueById(markets.data.pages),
    [
      isWatchlist,
      markets.data.pages,
      watched.data,
      watchlist.ids,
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
    getRowId: (coin) => coin.id,
    state: { sorting, columnVisibility },
    onSortingChange,
    onColumnVisibilityChange: setColumnVisibility,
    enableSortingRemoval: false,
  });

  const rows = table.getRowModel().rows;
  const virtualize = rows.length > PAGE_SIZE;
  const [scrollMargin, setScrollMargin] = useState(0);

  const bodyRef = useCallback((node: HTMLTableSectionElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(() =>
      setScrollMargin(node.getBoundingClientRect().top + window.scrollY),
    );
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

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

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Coin list"
          className="inline-flex h-9 items-center rounded-lg border bg-card p-0.5"
        >
          {VIEWS.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => void setParams({ view: value })}
              className={cn(
                'inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
                view === value && 'bg-accent text-foreground',
              )}
            >
              {value === 'watchlist' && (
                <Star className="size-3.5" aria-hidden="true" />
              )}

              {value === 'all' ? 'All coins' : 'Watchlist'}

              {value === 'watchlist' && watchlist.ids.length > 0 && (
                <span className="rounded bg-muted px-1 text-xs tabular">
                  {watchlist.ids.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="relative max-sm:order-last max-sm:w-full sm:ml-auto">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />

          <Input
            type="search"
            value={q}
            onChange={(event) => void setParams({ q: event.target.value })}
            placeholder="Filter loaded coins"
            aria-label="Filter loaded coins by name or symbol"
            className="h-9 bg-card pl-9 max-sm:h-10 sm:w-60"
          />
        </div>

        <DropdownMenu modal={false}>
          <Hint label="Choose columns">
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Choose columns"
                className="bg-card max-sm:ml-auto"
              >
                <Columns3 />
              </Button>
            </DropdownMenuTrigger>
          </Hint>

          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuLabel>Columns</DropdownMenuLabel>

            <DropdownMenuSeparator />

            {table
              .getAllLeafColumns()
              .filter((column) => column.getCanHide())
              .map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={column.getIsVisible()}
                  onCheckedChange={(checked) =>
                    column.toggleVisibility(checked)
                  }
                  onSelect={(event) => event.preventDefault()}
                >
                  {column.columnDef.meta?.label ?? column.id}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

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

            {visibleRows.map(({ item, row }) => (
              <DataTableRow
                key={row.id}
                row={row}
                table={table}
                className="relative"
                aria-rowindex={(item?.index ?? row.index) + 2}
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
                  <TableEmptyState
                    isWatchlist={isWatchlist}
                    query={q.trim()}
                    watchlistSize={watchlist.ids.length}
                    isLoading={
                      isWatchlist &&
                      watched.isPending &&
                      watchlistIds.length > 0
                    }
                    isError={isWatchlist && watched.isError}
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

        {!isWatchlist && (
          <p aria-live="polite" className="flex items-center gap-2">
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
            ) : (
              `${source.length.toLocaleString('en-US')} coins loaded${markets.hasNextPage ? '' : ' · end of list'}`
            )}
          </p>
        )}
      </div>
    </div>
  );
}

type TableEmptyStateProps = {
  isWatchlist: boolean;
  query: string;
  watchlistSize: number;
  isLoading: boolean;
  isError: boolean;
};

function TableEmptyState({
  isWatchlist,
  query,
  watchlistSize,
  isLoading,
  isError,
}: TableEmptyStateProps) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <LoaderCircle
          className="size-5 animate-spin text-muted-foreground"
          aria-label="Loading watchlist"
        />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        title="Watchlist prices are unavailable"
        description="CoinGecko did not respond. Prices will refresh automatically."
      />
    );
  }

  if (query) {
    return (
      <EmptyState
        title={`No loaded coins match “${query}”`}
        description="The filter only covers coins loaded in this list."
        action={
          <Button variant="outline" size="sm" onClick={() => openSearch(query)}>
            <Search aria-hidden="true" />
            Search all assets
          </Button>
        }
      />
    );
  }

  if (isWatchlist && watchlistSize === 0) {
    return (
      <EmptyState
        icon={Star}
        title="Your watchlist is empty"
        description="Select the star next to any coin to track it here. Your watchlist is stored in this browser."
      />
    );
  }

  return <EmptyState title="No coins to show" />;
}
