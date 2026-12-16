'use client';

import {
  startTransition,
  useId,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import * as Dialog from '@radix-ui/react-dialog';
import { Check, ChevronDown, LoaderCircle, Search, X } from 'lucide-react';

import { Button, Hint } from '@/components/ui';
import { cn } from '@/lib/utils';

export type FilterOverflowItem = {
  id: string;
  name: string;
  href: string;
};

type FilterOverflowMenuProps = {
  items: FilterOverflowItem[];
  active?: string;
  triggerLabel: string;
  shortTriggerLabel?: string;
  heading: string;
  searchPlaceholder: string;
  emptyLabel?: string;
  resetHref?: string;
  resetLabel?: string;
};

const MAX_VISIBLE_ITEMS = 80;

export function FilterOverflowMenu({
  items,
  active,
  triggerLabel,
  shortTriggerLabel,
  heading,
  searchPlaceholder,
  emptyLabel = 'No matches found.',
  resetHref,
  resetLabel,
}: FilterOverflowMenuProps) {
  const router = useRouter();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  // Choosing an item closes the picker and unmounts its links, so useLinkStatus
  // can't report the navigation. An optimistic update in the same transition
  // keeps the trigger busy and clears the active chip until the route commits.
  const [pending, setPending] = useOptimistic(false);

  const trimmed = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!trimmed) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(trimmed) ||
        item.id.toLowerCase().includes(trimmed),
    );
  }, [items, trimmed]);

  const visibleItems = useMemo(
    () =>
      filtered.length <= MAX_VISIBLE_ITEMS
        ? filtered
        : filtered.slice(0, MAX_VISIBLE_ITEMS),
    [filtered],
  );

  const clampedIndex =
    visibleItems.length > 0
      ? Math.min(activeIndex, visibleItems.length - 1)
      : -1;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery('');
      setActiveIndex(0);
    }
  };

  const selectItem = (item: FilterOverflowItem) => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
    if (item.id === active) return;
    startTransition(() => {
      setPending(true);
      router.push(item.href, { scroll: false });
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && visibleItems.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % visibleItems.length);
    } else if (event.key === 'ArrowUp' && visibleItems.length > 0) {
      event.preventDefault();
      setActiveIndex(
        (index) => (index - 1 + visibleItems.length) % visibleItems.length,
      );
    } else if (event.key === 'Enter' && clampedIndex >= 0) {
      const target = visibleItems[clampedIndex];
      if (target) {
        event.preventDefault();
        selectItem(target);
      }
    }
  };

  const activeOptionId =
    clampedIndex >= 0 && visibleItems[clampedIndex]
      ? `${listboxId}-${visibleItems[clampedIndex].id}`
      : undefined;

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-busy={pending || undefined}
          className="h-8 shrink-0 rounded-full bg-card text-xs max-sm:h-9"
        >
          {shortTriggerLabel ? (
            <>
              <span className="sm:hidden">{shortTriggerLabel}</span>

              <span className="max-sm:hidden">{triggerLabel}</span>
            </>
          ) : (
            triggerLabel
          )}

          {pending ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin" />

              <span hidden data-nav-pending />
            </>
          ) : (
            <ChevronDown aria-hidden="true" />
          )}
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/65 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />

        <Dialog.Content
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (pending) event.preventDefault();
          }}
          className="fixed top-3 left-1/2 z-50 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:top-[12dvh] sm:max-h-[70dvh]"
        >
          <Dialog.Title className="sr-only">{heading}</Dialog.Title>

          <Dialog.Description className="sr-only">
            {searchPlaceholder}
          </Dialog.Description>

          <div className="flex items-center gap-2 border-b px-3">
            <Search
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />

            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={visibleItems.length > 0}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={activeOptionId}
              aria-label={searchPlaceholder}
              value={query}
              maxLength={128}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              className="h-11 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            />

            {query && (
              <Hint label="Clear search">
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveIndex(0);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="relative inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none after:absolute after:-inset-1.5 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </Hint>
            )}

            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close picker"
                className="shrink-0 cursor-pointer rounded-md border bg-muted px-2 py-1 text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className="sm:hidden">Done</span>

                <span className="font-mono text-[0.65rem] max-sm:hidden">
                  ESC
                </span>
              </button>
            </Dialog.Close>
          </div>

          <div className="flex items-center justify-between border-b bg-muted/30 px-3 py-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {trimmed
                ? `${filtered.length} of ${items.length} matching`
                : heading}
            </span>

            {resetHref && resetLabel && active && (
              <Link
                href={resetHref}
                scroll={false}
                prefetch={false}
                onClick={() => handleOpenChange(false)}
                onNavigate={() => startTransition(() => setPending(true))}
                className="rounded-sm text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {resetLabel}
              </Link>
            )}
          </div>

          <div
            role="status"
            aria-live="polite"
            className="sr-only"
          >{`${filtered.length} options available`}</div>

          <div className="flex-1 overflow-y-auto p-1.5">
            {visibleItems.length > 0 ? (
              <>
                <ul id={listboxId} role="listbox" aria-label={heading}>
                  {visibleItems.map((item, index) => {
                    const selected = item.id === active;
                    const highlighted = index === clampedIndex;

                    return (
                      <li
                        key={item.id}
                        id={`${listboxId}-${item.id}`}
                        role="option"
                        aria-selected={selected}
                      >
                        <Link
                          href={item.href}
                          scroll={false}
                          prefetch={false}
                          onClick={() => handleOpenChange(false)}
                          onNavigate={
                            selected
                              ? undefined
                              : () => startTransition(() => setPending(true))
                          }
                          onMouseEnter={() => setActiveIndex(index)}
                          className={cn(
                            'flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm outline-none transition-colors max-sm:py-2.5',
                            highlighted
                              ? 'bg-accent text-accent-foreground'
                              : 'hover:bg-accent/60',
                            selected && 'font-medium text-foreground',
                          )}
                        >
                          <span className="truncate">{item.name}</span>

                          {selected && (
                            <Check
                              className="size-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {filtered.length > visibleItems.length && (
                  <p className="px-2.5 py-2 text-center text-xs text-muted-foreground">
                    {trimmed
                      ? `Showing first ${visibleItems.length} of ${filtered.length} matches — refine your search.`
                      : `Showing first ${visibleItems.length} of ${filtered.length} — type to filter all.`}
                  </p>
                )}
              </>
            ) : (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                {emptyLabel}
              </p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
