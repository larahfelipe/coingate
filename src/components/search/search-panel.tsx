'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import * as Dialog from '@radix-ui/react-dialog';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LoaderCircle, RotateCw, Search, X } from 'lucide-react';

import { Button, Hint } from '@/components/ui';
import { useDebouncedState } from '@/hooks/use-debounced-state';
import { ApiError, fetchApi } from '@/lib/api-client';
import { cn } from '@/lib/utils';

import {
  groupSearchItems,
  NAVIGATION_ITEMS,
  type SearchResponse,
  type SearchResultItem,
  toSearchItems,
} from './search-items';
import { SearchResultsList } from './search-results';

const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 64;

type SearchPanelProps = {
  initialQuery: string;
  onNavigate: () => void;
};

export function SearchPanel({ initialQuery, onNavigate }: SearchPanelProps) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const scrollIntoViewRef = useRef(false);
  const [value, debounced, setValue] = useDebouncedState(
    initialQuery.slice(0, MAX_QUERY_LENGTH),
    250,
  );
  const [activeIndex, setActiveIndex] = useState(0);

  const trimmedInput = value.trim();
  const normalizedInput = trimmedInput.toLowerCase();
  const query = debounced.trim().toLowerCase();
  const enabled = query.length >= MIN_QUERY_LENGTH;
  const showShortHint =
    trimmedInput.length > 0 && trimmedInput.length < MIN_QUERY_LENGTH;

  const { data, isFetching, isPlaceholderData, isError, error, refetch } =
    useQuery({
      queryKey: ['search', query],
      queryFn: ({ signal }) =>
        fetchApi<SearchResponse>('/api/search', { q: query }, signal),
      enabled,
      staleTime: (q) => (q.state.data?.partial ? 15_000 : 5 * 60_000),
      placeholderData: keepPreviousData,
    });

  const isDebouncing =
    normalizedInput.length >= MIN_QUERY_LENGTH && normalizedInput !== query;
  const isStale = isDebouncing || isPlaceholderData;

  const items = useMemo(() => {
    if (trimmedInput.length === 0) return NAVIGATION_ITEMS;
    if (showShortHint || isError) return [];
    return enabled ? toSearchItems(data) : [];
  }, [trimmedInput.length, showShortHint, isError, enabled, data]);

  const groups = useMemo(() => groupSearchItems(items), [items]);
  const clampedIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : -1;
  const activeItem = clampedIndex >= 0 ? items[clampedIndex] : undefined;

  useEffect(() => {
    if (!scrollIntoViewRef.current) return;
    scrollIntoViewRef.current = false;
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [clampedIndex]);

  const select = (item: SearchResultItem | undefined) => {
    if (!item) return;
    onNavigate();
    router.push(item.href);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!items.length) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      scrollIntoViewRef.current = true;
      setActiveIndex((clampedIndex + delta + items.length) % items.length);
    } else if (event.key === 'Enter' && !isStale && !isFetching) {
      event.preventDefault();
      select(activeItem);
    }
  };

  const clearInput = () => {
    setValue('');
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const optionId = (index: number) => `${listId}-option-${index}`;
  const showEmpty =
    enabled && !isStale && !isFetching && !isError && items.length === 0;
  const isClientError = error instanceof ApiError && error.status === 400;

  const statusAnnouncement = (() => {
    if (showShortHint) return 'Type at least 2 characters to search.';
    if (isFetching || isDebouncing) return 'Searching…';
    if (isError) return 'Search failed.';
    if (showEmpty) return `No results for ${query}.`;
    if (enabled) {
      return `${items.length} ${items.length === 1 ? 'result' : 'results'} found.${data?.partial ? ' Some sources did not respond.' : ''}`;
    }
    return '';
  })();

  return (
    <>
      <div className="flex items-center gap-2.5 border-b px-3.5 sm:px-4">
        {isFetching || isDebouncing ? (
          <LoaderCircle
            className="size-4 shrink-0 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ) : (
          <Search
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        )}

        <input
          ref={inputRef}
          autoFocus
          maxLength={MAX_QUERY_LENGTH}
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            clampedIndex >= 0 ? optionId(clampedIndex) : undefined
          }
          aria-label="Search coins, exchanges and DEX pools"
          placeholder="Search coins, exchanges, pools…"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        />

        {value && (
          <Hint label="Clear search" side="bottom">
            <button
              type="button"
              onClick={clearInput}
              aria-label="Clear search"
              className="relative inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors after:absolute after:-inset-1.5 hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </Hint>
        )}

        <Dialog.Close
          aria-label="Close search"
          className="shrink-0 cursor-pointer rounded-md border bg-muted px-2 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:hidden"
        >
          Cancel
        </Dialog.Close>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {statusAnnouncement}
      </div>

      <div className="overflow-y-auto overscroll-contain p-2">
        {showShortHint && (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            Type at least 2 characters to search coins, exchanges and pools.
          </p>
        )}

        {isError && (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 px-3 py-6 text-center"
          >
            <p className="text-sm text-muted-foreground">
              {isClientError
                ? 'Try a shorter search term (2–64 characters).'
                : 'Search is unavailable right now. Please try again shortly.'}
            </p>

            {isClientError ? (
              <Button variant="ghost" size="sm" onClick={clearInput}>
                Clear search
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                disabled={isFetching}
              >
                <RotateCw
                  className={cn(isFetching && 'animate-spin')}
                  aria-hidden="true"
                />
                Try again
              </Button>
            )}
          </div>
        )}

        {showEmpty && (
          <div className="flex flex-col items-center gap-3 px-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              {`No results for “${query}”.`}
            </p>

            <Button variant="ghost" size="sm" onClick={clearInput}>
              Clear search
            </Button>
          </div>
        )}

        {data?.partial && enabled && !isStale && !isError && (
          <p className="px-3 pb-2 text-xs text-muted-foreground">
            Some sources did not respond; results may be incomplete.
          </p>
        )}

        <SearchResultsList
          listId={listId}
          listRef={listRef}
          groups={groups}
          activeIndex={clampedIndex}
          dimmed={isStale}
          optionId={optionId}
          onHighlight={setActiveIndex}
          onSelect={select}
        />
      </div>

      <div className="flex items-center gap-4 border-t px-4 py-2 text-[0.7rem] text-muted-foreground max-sm:hidden">
        <span>
          <kbd className="font-sans">↑↓</kbd> navigate
        </span>

        <span>
          <kbd className="font-sans">↵</kbd> open
        </span>

        <span>
          <kbd className="font-sans">esc</kbd> close
        </span>
      </div>
    </>
  );
}
