'use client';

import { startTransition, useMemo, useOptimistic, useState } from 'react';

import Link from 'next/link';

import { Check, ChevronDown, LoaderCircle, Search, X } from 'lucide-react';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Hint,
} from '@/components/ui';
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
  heading: string;
  searchPlaceholder: string;
  emptyLabel?: string;
  resetHref?: string;
  resetLabel?: string;
};

export function FilterOverflowMenu({
  items,
  active,
  triggerLabel,
  heading,
  searchPlaceholder,
  emptyLabel = 'No matches found.',
  resetHref,
  resetLabel,
}: FilterOverflowMenuProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Choosing an item closes the menu and unmounts its links, so useLinkStatus
  // can't report the navigation. An optimistic update in the same event shares
  // the transition and reverts when the next route commits.
  const [pending, setPending] = useOptimistic(false);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(trimmed) ||
        item.id.toLowerCase().includes(trimmed),
    );
  }, [items, query]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery('');
  };

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-busy={pending || undefined}
          className="h-8 shrink-0 rounded-full bg-card text-xs"
        >
          {triggerLabel}

          {pending ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin" />

              <span hidden data-nav-pending />
            </>
          ) : (
            <ChevronDown aria-hidden="true" />
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-64 p-0"
        onCloseAutoFocus={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <div className="border-b p-2">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
              aria-hidden="true"
            />

            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                // Keep typing inside the filter input from triggering Radix
                // menu typeahead focus jumps.
                if (event.key !== 'Escape') event.stopPropagation();
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-8 w-full rounded-md border border-input bg-background pr-7 pl-8 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />

            {query && (
              <Hint label="Clear search">
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 inline-grid size-5 cursor-pointer place-items-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </Hint>
            )}
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto p-1">
          <div className="flex items-center justify-between px-2 py-1">
            <DropdownMenuLabel className="p-0 text-xs text-muted-foreground">
              {heading}
            </DropdownMenuLabel>

            {resetHref && resetLabel && active && (
              <Link
                href={resetHref}
                scroll={false}
                onClick={() => setOpen(false)}
                onNavigate={() => startTransition(() => setPending(true))}
                className="rounded-sm text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {resetLabel}
              </Link>
            )}
          </div>

          <DropdownMenuSeparator />

          {filtered.length > 0 ? (
            filtered.map((item) => {
              const selected = item.id === active;

              return (
                <DropdownMenuItem key={item.id} asChild>
                  <Link
                    href={item.href}
                    scroll={false}
                    onNavigate={
                      selected
                        ? undefined
                        : () => startTransition(() => setPending(true))
                    }
                    aria-current={selected ? 'true' : undefined}
                    className={cn(
                      'flex items-center justify-between gap-2',
                      selected && 'font-medium text-foreground',
                    )}
                  >
                    <span className="truncate">{item.name}</span>

                    {selected && (
                      <Check
                        className="size-3.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                </DropdownMenuItem>
              );
            })
          ) : (
            <p className="px-2 py-4 text-center text-xs text-muted-foreground">
              {emptyLabel}
            </p>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
