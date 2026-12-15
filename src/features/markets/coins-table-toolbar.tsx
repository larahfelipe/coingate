'use client';

import { useState } from 'react';

import { type ColumnVisibilityState } from '@tanstack/react-table';
import { Columns3, RotateCcw, Star } from 'lucide-react';

import { FilterInput } from '@/components/data/filter-input';
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Hint,
} from '@/components/ui';
import { cn } from '@/lib/utils';

import { DEFAULT_HIDDEN_COLUMNS } from './coin-columns';

export const VIEWS = ['all', 'watchlist'] as const;
export type CoinTableView = (typeof VIEWS)[number];

type HideableColumn = {
  id: string;
  label: string;
  visible: boolean;
  toggle: (visible: boolean) => void;
};

type CoinsTableToolbarProps = {
  view: CoinTableView;
  onViewChange: (view: CoinTableView) => void;
  watchlistCount: number;
  query: string;
  onQueryChange: (query: string) => void;
  columns: HideableColumn[];
  columnVisibility: ColumnVisibilityState;
  onResetColumns: () => void;
};

const isDefaultVisibility = (visibility: ColumnVisibilityState) => {
  const entries = Object.entries(visibility);
  const defaults = Object.entries(DEFAULT_HIDDEN_COLUMNS);
  if (entries.length !== defaults.length) return false;
  return defaults.every(([key, value]) => visibility[key] === value);
};

export function CoinsTableToolbar({
  view,
  onViewChange,
  watchlistCount,
  query,
  onQueryChange,
  columns,
  columnVisibility,
  onResetColumns,
}: CoinsTableToolbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const customized = !isDefaultVisibility(columnVisibility);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Coin list view"
        className="inline-flex h-9 items-center rounded-lg border bg-card p-0.5"
      >
        {VIEWS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            onClick={() => onViewChange(value)}
            className={cn(
              'inline-flex h-full cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
              view === value && 'bg-accent text-foreground',
            )}
          >
            {value === 'watchlist' && (
              <Star className="size-3.5" aria-hidden="true" />
            )}

            {value === 'all' ? 'All coins' : 'Watchlist'}

            {value === 'watchlist' && watchlistCount > 0 && (
              <span className="rounded bg-muted px-1 text-xs tabular">
                {watchlistCount}
              </span>
            )}
          </button>
        ))}
      </div>

      <FilterInput
        value={query}
        onChange={onQueryChange}
        label="Filter loaded coins by name or symbol"
        placeholder="Filter loaded coins"
        className="max-sm:order-last max-sm:w-full sm:ml-auto sm:w-60"
      />

      <DropdownMenu modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
        <Hint label="Choose columns" open={menuOpen ? false : undefined}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label="Choose columns"
              className="relative bg-card max-sm:ml-auto"
            >
              <Columns3 />

              {customized && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
                />
              )}
            </Button>
          </DropdownMenuTrigger>
        </Hint>

        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuLabel>Columns</DropdownMenuLabel>

          <DropdownMenuSeparator />

          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.visible}
              onCheckedChange={column.toggle}
              onSelect={(event) => event.preventDefault()}
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}

          {customized && (
            <>
              <DropdownMenuSeparator />

              <DropdownMenuItem onSelect={onResetColumns}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Reset to default
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
