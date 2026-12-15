'use client';

import { LoaderCircle, RotateCw } from 'lucide-react';

import { RelativeTime } from '@/components/data/relative-time';
import { Button } from '@/components/ui';
import { openSearch } from '@/lib/search-events';
import { cn } from '@/lib/utils';

type CoinsTableFooterProps = {
  sentinelRef: (node: HTMLDivElement | null) => void;
  fetchedAt: number | null;
  isWatchlist: boolean;
  isRefreshing: boolean;
  isRefreshPaused: boolean;
  isRefreshError: boolean;
  onRefresh: () => void;
  query: string;
  rawQuery: string;
  matchCount: number;
  loadedCount: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  manualLoadMore: boolean;
  onLoadMore: () => void;
};

export function CoinsTableFooter({
  sentinelRef,
  fetchedAt,
  isWatchlist,
  isRefreshing,
  isRefreshPaused,
  isRefreshError,
  onRefresh,
  query,
  rawQuery,
  matchCount,
  loadedCount,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  manualLoadMore,
  onLoadMore,
}: CoinsTableFooterProps) {
  const showManualLoad =
    !isWatchlist &&
    !query &&
    hasNextPage &&
    manualLoadMore &&
    !isFetchingNextPage &&
    !isFetchNextPageError;

  return (
    <div
      ref={sentinelRef}
      className="flex min-h-10 flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"
    >
      {fetchedAt !== null && (
        <p className="flex flex-wrap items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'size-1.5 rounded-full',
              isRefreshError
                ? 'bg-down'
                : isRefreshPaused
                  ? 'bg-warning'
                  : 'bg-up',
              isRefreshing ? 'animate-pulse' : 'opacity-70',
            )}
          />

          <span className="inline-flex flex-wrap items-center gap-1">
            <span>
              {isRefreshError
                ? 'Live refresh paused · last updated'
                : isRefreshPaused
                  ? 'Auto-refresh paused · updated'
                  : 'Live from CoinGecko · updated'}
            </span>

            <RelativeTime value={fetchedAt} />
          </span>

          {(isRefreshPaused || isRefreshError) && (
            <Button
              variant="link"
              size="sm"
              disabled={isRefreshing}
              className="h-auto p-0 text-xs"
              onClick={onRefresh}
            >
              <RotateCw
                className={cn('size-3', isRefreshing && 'animate-spin')}
                aria-hidden="true"
              />
              Refresh
            </Button>
          )}
        </p>
      )}

      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-2 sm:ml-auto"
      >
        {isFetchingNextPage && (
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        )}

        {isFetchNextPageError ? (
          <>
            <span>Couldn’t load more coins.</span>

            <Button
              variant="link"
              size="sm"
              className="h-auto p-0 text-xs"
              onClick={onLoadMore}
            >
              Retry
            </Button>
          </>
        ) : query && matchCount > 0 ? (
          <>
            <span>
              {isWatchlist
                ? `Showing ${matchCount.toLocaleString('en-US')} of ${loadedCount.toLocaleString('en-US')} watched coins`
                : `Showing ${matchCount.toLocaleString('en-US')} of ${loadedCount.toLocaleString('en-US')} loaded coins`}
            </span>

            {!isWatchlist && (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={() => openSearch(rawQuery)}
              >
                Search all assets
              </Button>
            )}
          </>
        ) : !isWatchlist && loadedCount > 0 ? (
          <>
            <span>
              {`${loadedCount.toLocaleString('en-US')} coins loaded${hasNextPage ? '' : ' · end of list'}`}
            </span>

            {showManualLoad && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={onLoadMore}
              >
                Load more
              </Button>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
