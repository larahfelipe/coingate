'use client';

import { LoaderCircle, RotateCw, Search, Star } from 'lucide-react';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { openSearch } from '@/lib/search-events';

type CoinsTableEmptyProps = {
  isWatchlist: boolean;
  query: string;
  watchlistSize: number;
  isLoading: boolean;
  isError: boolean;
  onClearQuery: () => void;
  onBrowseAll: () => void;
  onRetryWatchlist: () => void;
};

export function CoinsTableEmpty({
  isWatchlist,
  query,
  watchlistSize,
  isLoading,
  isError,
  onClearQuery,
  onBrowseAll,
  onRetryWatchlist,
}: CoinsTableEmptyProps) {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-busy="true"
        className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"
      >
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Loading watchlist…
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        role="alert"
        title="Watchlist prices are unavailable"
        description="CoinGecko did not respond. Try refreshing in a moment."
        action={
          <Button variant="outline" size="sm" onClick={onRetryWatchlist}>
            <RotateCw aria-hidden="true" />
            Try again
          </Button>
        }
      />
    );
  }

  if (query) {
    return (
      <EmptyState
        title={`No loaded coins match “${query}”`}
        description="This filter only covers coins loaded in the table."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => openSearch(query)}
            >
              <Search aria-hidden="true" />
              Search all assets
            </Button>

            <Button variant="ghost" size="sm" onClick={onClearQuery}>
              Clear filter
            </Button>
          </div>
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
        action={
          <Button variant="outline" size="sm" onClick={onBrowseAll}>
            Browse all coins
          </Button>
        }
      />
    );
  }

  if (isWatchlist && watchlistSize > 0) {
    return (
      <EmptyState
        icon={Star}
        title="Watched coins are currently unavailable"
        description="CoinGecko did not return market data for the coins saved in your watchlist."
        action={
          <Button variant="outline" size="sm" onClick={onBrowseAll}>
            Browse all coins
          </Button>
        }
      />
    );
  }

  return <EmptyState title="No coins to show" />;
}
