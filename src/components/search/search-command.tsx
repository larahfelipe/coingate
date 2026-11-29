'use client';

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { useRouter } from 'next/navigation';

import * as Dialog from '@radix-ui/react-dialog';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight, LoaderCircle, Search } from 'lucide-react';

import { TokenIcon } from '@/components/data/token-icon';
import { useDebouncedState } from '@/hooks/use-debounced-state';
import { fetchApi } from '@/lib/api-client';
import { formatCompactUsd } from '@/lib/format';
import { OPEN_SEARCH_EVENT } from '@/lib/search-events';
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
};

const MIN_QUERY_LENGTH = 2;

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

const NAVIGATION_ITEMS: ResultItem[] = NAV_ITEMS.map(({ href, label }) => ({
  key: `nav:${href}`,
  group: 'Go to',
  href,
  title: label,
}));

const subscribeToPlatform = () => () => {};
const isApplePlatform = () => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

function ShortcutHint() {
  const apple = useSyncExternalStore(
    subscribeToPlatform,
    isApplePlatform,
    () => null,
  );
  if (apple === null) return null;

  return (
    <kbd className="ml-auto rounded border bg-muted px-1.5 font-sans text-[0.7rem] font-medium max-sm:hidden">
      {apple ? '⌘K' : 'Ctrl K'}
    </kbd>
  );
}

export function SearchCommand() {
  const [open, setOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');

      if (
        (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) ||
        (event.key === '/' && !typing)
      ) {
        event.preventDefault();
        setInitialQuery('');
        setOpen((value) => !value);
      }
    };
    const onOpenRequest = (event: Event) => {
      setInitialQuery(
        event instanceof CustomEvent && typeof event.detail === 'string'
          ? event.detail
          : '',
      );
      setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
    };
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground max-sm:size-9 max-sm:justify-center max-sm:px-0 sm:w-56"
        aria-label="Search coins, exchanges and pools"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />

        <span className="max-sm:hidden">Search</span>

        <ShortcutHint />
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />

        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[12vh] left-1/2 z-50 flex max-h-[70vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-popover shadow-2xl data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>

          {open && (
            <SearchPanel
              initialQuery={initialQuery}
              onNavigate={() => setOpen(false)}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchPanel({
  initialQuery,
  onNavigate,
}: {
  initialQuery: string;
  onNavigate: () => void;
}) {
  const router = useRouter();
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [value, debounced, setValue] = useDebouncedState(initialQuery, 250);
  const [activeIndex, setActiveIndex] = useState(0);
  const query = debounced.trim();
  const enabled = query.length >= MIN_QUERY_LENGTH;

  const { data, isFetching, isError } = useQuery({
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
  const activeItem = items[Math.min(activeIndex, items.length - 1)];
  const activeHref = activeItem?.href;

  useEffect(() => {
    if (activeHref) router.prefetch(activeHref);
  }, [activeHref, router]);

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const select = (item: ResultItem | undefined) => {
    if (!item) return;
    onNavigate();
    router.push(item.href);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex(
        (index) => (index + delta + items.length) % Math.max(items.length, 1),
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      select(activeItem);
    }
  };

  const optionId = (index: number) => `${listId}-option-${index}`;
  const showEmpty = enabled && !isFetching && !isError && items.length === 0;

  return (
    <>
      <div className="flex items-center gap-3 border-b px-4">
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
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeItem ? optionId(items.indexOf(activeItem)) : undefined
          }
          aria-label="Search coins, exchanges and DEX pools"
          placeholder="Search coins, exchanges, pools…"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
          className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>

      <div className="overflow-y-auto overscroll-contain p-2">
        {isError && (
          <p
            role="alert"
            className="px-3 py-6 text-center text-sm text-muted-foreground"
          >
            Search is unavailable right now. Please try again shortly.
          </p>
        )}

        {showEmpty && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No results for “{query}”.
          </p>
        )}

        {data?.partial && enabled && (
          <p className="px-3 pb-2 text-xs text-muted-foreground">
            Some sources did not respond; results may be incomplete.
          </p>
        )}

        <ul ref={listRef} id={listId} role="listbox" aria-label="Results">
          {items.map((item, index) => {
            const showGroup = item.group !== items[index - 1]?.group;
            const selected = item === activeItem;

            return (
              <li key={item.key} role="presentation">
                {showGroup && (
                  <p
                    role="presentation"
                    className="px-3 pt-3 pb-1.5 text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase"
                  >
                    {item.group}
                  </p>
                )}

                <div
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  onPointerMove={() => setActiveIndex(index)}
                  onClick={() => select(item)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm',
                    selected && 'bg-accent',
                  )}
                >
                  {item.image !== undefined && (
                    <TokenIcon src={item.image} name={item.title} size={22} />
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

      <div className="flex items-center gap-4 border-t px-4 py-2 text-[0.7rem] text-muted-foreground">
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
