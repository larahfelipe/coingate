'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { Check, ChevronDown, Filter, X } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { FilterInput } from '@/components/data/filter-input';
import { EmptyState } from '@/components/data/states';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';
import { cn } from '@/lib/utils';

import { createProtocolColumns, type ProtocolRow } from './protocol-columns';

const ALL_CATEGORIES = '';
const BY_TVL = [{ id: 'tvl', desc: true }];
const getRowId = (protocol: ProtocolRow) => protocol.id;

export function ProtocolsTable({
  protocols,
  chain,
}: {
  protocols: ProtocolRow[];
  chain?: string;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const columns = useMemo(() => createProtocolColumns(chain), [chain]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const protocol of protocols) {
      if (protocol.category) {
        counts.set(protocol.category, (counts.get(protocol.category) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [protocols]);

  const data = useMemo(() => {
    let rows =
      category === ALL_CATEGORIES
        ? protocols
        : protocols.filter((protocol) => protocol.category === category);

    if (deferredQuery) {
      rows = rows.filter(
        (protocol) =>
          protocol.name.toLowerCase().includes(deferredQuery) ||
          (protocol.category?.toLowerCase().includes(deferredQuery) ?? false) ||
          protocol.chainsSearch.includes(deferredQuery),
      );
    }
    return rows;
  }, [protocols, category, deferredQuery]);

  const hasFilters = category !== ALL_CATEGORIES || deferredQuery.length > 0;
  const resetFilters = () => {
    setCategory(ALL_CATEGORIES);
    setQuery('');
  };

  return (
    <div className="flex flex-col gap-3">
      {protocols.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-5">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  'h-9 bg-card text-xs font-medium max-sm:h-10',
                  category !== ALL_CATEGORIES && 'border-foreground/30',
                )}
              >
                <Filter
                  className="size-3.5 text-muted-foreground"
                  aria-hidden="true"
                />

                <span>
                  {category === ALL_CATEGORIES ? 'All categories' : category}
                </span>

                <ChevronDown
                  className="size-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="start"
              className="max-h-72 w-56 overflow-y-auto"
            >
              <DropdownMenuLabel>Category</DropdownMenuLabel>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onSelect={() => setCategory(ALL_CATEGORIES)}
                className="justify-between"
              >
                <span>{`All (${protocols.length})`}</span>

                {category === ALL_CATEGORIES && (
                  <Check className="size-3.5 text-primary" aria-hidden="true" />
                )}
              </DropdownMenuItem>

              {categories.map(([name, count]) => (
                <DropdownMenuItem
                  key={name}
                  onSelect={() => setCategory(name)}
                  className="justify-between gap-2"
                >
                  <span className="truncate">{`${name} (${count})`}</span>

                  {category === name && (
                    <Check
                      className="size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground max-sm:h-10"
            >
              <X className="size-3.5" aria-hidden="true" />
              Reset
            </Button>
          )}

          <span
            aria-live="polite"
            className="text-xs text-muted-foreground tabular"
          >
            {hasFilters ? `${data.length} of ${protocols.length}` : ''}
          </span>

          <FilterInput
            value={query}
            onChange={setQuery}
            label="Filter protocols by name, category or chain"
            placeholder="Filter protocols"
            className="max-sm:w-full sm:ml-auto sm:w-60"
          />
        </div>
      )}

      <DataTable
        data={data}
        columns={columns}
        label={
          chain ? `DeFi protocols on ${chain} by TVL` : 'DeFi protocols by TVL'
        }
        getRowId={getRowId}
        initialSorting={BY_TVL}
        empty={
          hasFilters ? (
            <EmptyState
              title="No protocols match these filters"
              description="Try a different category or clear your search query."
              action={
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No protocols reported"
              description={
                chain
                  ? `DefiLlama returned no protocols with TVL on ${chain}.`
                  : 'DefiLlama returned no protocols.'
              }
            />
          )
        }
      />
    </div>
  );
}
