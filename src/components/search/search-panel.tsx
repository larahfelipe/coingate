'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import * as Dialog from '@radix-ui/react-dialog';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Coins,
  Droplets,
  Landmark,
  Layers,
  LoaderCircle,
  type LucideIcon,
  RotateCw,
  Search,
  X,
} from 'lucide-react';

import { TokenIcon } from '@/components/data/token-icon';
import { Button, Hint } from '@/components/ui';
import { useDebouncedState } from '@/hooks/use-debounced-state';
import { fetchApi } from '@/lib/api-client';
import { formatCompactUsd } from '@/lib/format';
import { NAV_ITEMS } from '@/lib/site';
import { cn } from '@/lib/utils';
import { type SearchResults } from '@/types';

type SearchResponse = SearchResults & { partial: boolean };

type ResultItem = {
  key: string;
  group: string;
  href: string;
  title: string;
  subtitle?: string;
  meta?: string;
  image?: string | null;
  icon?: LucideIcon;
};

const MIN_QUERY_LENGTH = 2;

const NAV_ICONS: Record<string, LucideIcon> = {
  '/coins': Coins,
  '/categories': Layers,
  '/exchanges': Building2,
  '/dex': ArrowLeftRight,
  '/pools': Droplets,
  '/defi': Landmark,
};

const NAVIGATION_ITEMS: ResultItem[] = NAV_ITEMS.map(({ href, label }) => ({
  key: `nav:${href}`,
  group: 'Go to',
  href,
  title: label,
  icon: NAV_ICONS[href],
}));

const toItems = (data: SearchResponse | undefined): ResultItem[] => [
  ...(data?.coins ?? []).map((coin) => ({
    key: `coin:${coin.id}`,
    group: 'Coins',
    href: `/coins/${coin.id}`,
    title: coin.name,
    subtitle: coin.symbol,
    meta: coin.rank ? `#${coin.rank}` : undefined,
    image: coin.image,
  })),
  ...(data?.exchanges ?? []).map((exchange) => ({
    key: `exchange:${exchange.id}`,
    group: 'Exchanges',
    href: `/exchanges/${exchange.id}`,
    title: exchange.name,
    image: exchange.image,
  })),
  ...(data?.pools ?? []).map((pool) => ({
    key: `pool:${pool.id}`,
    group: 'DEX pools',
    href: `/dex/${pool.network}/${pool.address}`,
    title: pool.name,
    subtitle: `${pool.dexName} · ${pool.networkName}`,
    meta: pool.liquidityUsd
      ? `${formatCompactUsd(pool.liquidityUsd)} liq.`
      : undefined,
  })),
];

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
  const [value, debounced, setValue] = useDebouncedState(initialQuery, 250);
  const [activeIndex, setActiveIndex] = useState(0);
  const trimmedInput = value.trim();
  const query = debounced.trim().toLowerCase();
  const enabled = query.length >= MIN_QUERY_LENGTH;

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['search', query],
    queryFn: ({ signal }) =>
      fetchApi<SearchResponse>('/api/search', { q: query }, signal),
    enabled,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

  const items = useMemo(
    () => (enabled ? toItems(data) : NAVIGATION_ITEMS),
    [data, enabled],
  );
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

  const select = (item: ResultItem | undefined) => {
    if (!item) return;
    onNavigate();
    router.push(item.href);
  };

  const moveSelection = (nextIndex: number) => {
    scrollIntoViewRef.current = true;
    setActiveIndex(nextIndex);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!items.length) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      moveSelection((clampedIndex + delta + items.length) % items.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      moveSelection(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      moveSelection(items.length - 1);
    } else if (event.key === 'Enter') {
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
  const showShortHint =
    trimmedInput.length > 0 && trimmedInput.length < MIN_QUERY_LENGTH;
  const showEmpty = enabled && !isFetching && !isError && items.length === 0;

  return (
    <>
      <div className="flex items-center gap-2.5 border-b px-4">
        {isFetching ? (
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
          role="combobox"
          aria-expanded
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
          className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />

        {value && (
          <Hint label="Clear search" side="bottom">
            <button
              type="button"
              onClick={clearInput}
              aria-label="Clear search"
              className="inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </Hint>
        )}

        <Hint label="Close" side="bottom">
          <Dialog.Close
            aria-label="Close search"
            className="inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:hidden"
          >
            <X className="size-4" aria-hidden="true" />
          </Dialog.Close>
        </Hint>
      </div>

      <div className="overflow-y-auto overscroll-contain p-2">
        {showShortHint && (
          <p className="px-3 pt-1 pb-2 text-xs text-muted-foreground">
            Type at least 2 characters to search coins, exchanges and pools.
          </p>
        )}

        {isError && (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 px-3 py-6 text-center"
          >
            <p className="text-sm text-muted-foreground">
              Search is unavailable right now. Please try again shortly.
            </p>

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

        {data?.partial && enabled && (
          <p className="px-3 pb-2 text-xs text-muted-foreground">
            Some sources did not respond; results may be incomplete.
          </p>
        )}

        <ul ref={listRef} id={listId} role="listbox" aria-label="Results">
          {items.map((item, index) => {
            const showGroup = item.group !== items[index - 1]?.group;
            const selected = index === clampedIndex;
            const ItemIcon = item.icon;

            return (
              <li key={item.key} role="presentation">
                {showGroup && (
                  <p
                    role="presentation"
                    className="px-3 pt-3 pb-1.5 text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase first:pt-1.5"
                  >
                    {item.group}
                  </p>
                )}

                <div
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  onPointerMove={() => {
                    if (activeIndex !== index) setActiveIndex(index);
                  }}
                  onClick={() => select(item)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                    selected && 'bg-accent',
                  )}
                >
                  {item.image !== undefined ? (
                    <TokenIcon src={item.image} name={item.title} size={22} />
                  ) : (
                    ItemIcon && (
                      <span className="grid size-[22px] shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                        <ItemIcon className="size-3.5" aria-hidden="true" />
                      </span>
                    )
                  )}

                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{item.title}</span>

                    {item.subtitle && (
                      <span className="ml-2 text-muted-foreground">
                        {item.subtitle}
                      </span>
                    )}
                  </span>

                  {item.meta && (
                    <span className="shrink-0 text-xs text-muted-foreground tabular">
                      {item.meta}
                    </span>
                  )}

                  {selected && (
                    <ArrowRight
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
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
