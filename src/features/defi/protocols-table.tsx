'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { Check, ChevronDown, Filter, X } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { CompactUsd } from '@/components/data/compact-usd';
import { ExternalLink } from '@/components/data/external-link';
import { FilterInput } from '@/components/data/filter-input';
import { PercentChange } from '@/components/data/percent-change';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';
import { formatRatio } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { cn } from '@/lib/utils';

export type ProtocolRow = {
  id: string;
  rank: number;
  name: string;
  slug: string;
  logo: string | null;
  category: string | null;
  topChains: string[];
  extraChains: number;
  tvl: number;
  change1d: number | null;
  change7d: number | null;
  mcapToTvl: number | null;
};

const helper = createDataColumnHelper<ProtocolRow>();

const ALL_CATEGORIES = '';

const createColumns = (chain: string | undefined) =>
  helper.columns([
    helper.accessor('rank', {
      header: '#',
      meta: { className: 'w-12 text-muted-foreground tabular', label: 'Rank' },
    }),
    helper.accessor('name', {
      header: 'Protocol',
      sortFn: 'text',
      meta: { className: 'min-w-52' },
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <TokenIcon src={row.original.logo} name={row.original.name} />

          <div className="flex min-w-0 flex-col">
            <ExternalLink
              href={SOURCES.DefiLlama.protocol(row.original.slug)}
              className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              <span className="truncate">{row.original.name}</span>
            </ExternalLink>

            <span className="truncate text-xs text-muted-foreground">
              {row.original.topChains.join(', ')}

              {row.original.extraChains > 0 && ` +${row.original.extraChains}`}
            </span>
          </div>
        </div>
      ),
    }),
    helper.accessor((protocol) => protocol.category ?? undefined, {
      id: 'category',
      header: 'Category',
      sortFn: 'text',
      sortUndefined: 'last',
      meta: { className: 'whitespace-nowrap text-muted-foreground' },
      cell: ({ getValue }) => getValue() ?? '—',
    }),
    helper.accessor('tvl', {
      header: chain ? `TVL on ${chain}` : 'TVL',
      sortDescFirst: true,
      meta: { align: 'right', label: chain ? `TVL on ${chain}` : 'TVL' },
      cell: ({ getValue }) => <CompactUsd value={getValue()} />,
    }),
    helper.accessor((protocol) => numericValue(protocol.change1d), {
      id: 'change1d',
      header: chain ? '1d (all chains)' : '1d',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right', label: '1d TVL change' },
      cell: ({ getValue }) => <PercentChange value={getValue()} />,
    }),
    helper.accessor((protocol) => numericValue(protocol.change7d), {
      id: 'change7d',
      header: chain ? '7d (all chains)' : '7d',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right', label: '7d TVL change' },
      cell: ({ getValue }) => <PercentChange value={getValue()} />,
    }),
    helper.accessor((protocol) => numericValue(protocol.mcapToTvl), {
      id: 'mcapToTvl',
      header: 'Mcap / TVL',
      sortUndefined: 'last',
      meta: {
        align: 'right',
        label: 'Market cap to total TVL ratio',
        hint: 'Calculated: the protocol token’s market cap ÷ the protocol’s total TVL, both from DefiLlama.',
      },
      cell: ({ getValue }) => formatRatio(getValue()),
    }),
  ]);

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
  const columns = useMemo(() => createColumns(chain), [chain]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const protocol of protocols) {
      if (protocol.category)
        counts.set(protocol.category, (counts.get(protocol.category) ?? 0) + 1);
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
          protocol.topChains.some((item) =>
            item.toLowerCase().includes(deferredQuery),
          ),
      );
    }
    return rows;
  }, [protocols, category, deferredQuery]);

  const hasFilters = category !== ALL_CATEGORIES || query.trim().length > 0;
  const resetFilters = () => {
    setCategory(ALL_CATEGORIES);
    setQuery('');
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 px-5">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                'h-9 bg-card text-xs font-medium',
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
            className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
            Reset
          </Button>
        )}

        {hasFilters && (
          <span
            aria-live="polite"
            className="text-xs text-muted-foreground tabular"
          >
            {`${data.length} of ${protocols.length}`}
          </span>
        )}

        <FilterInput
          value={query}
          onChange={setQuery}
          label="Filter protocols by name, category or chain"
          placeholder="Filter protocols"
          className="max-sm:w-full sm:ml-auto sm:w-60"
        />
      </div>

      <DataTable
        data={data}
        columns={columns}
        label={
          chain ? `DeFi protocols on ${chain} by TVL` : 'DeFi protocols by TVL'
        }
        getRowId={getRowId}
        initialSorting={BY_TVL}
        empty={
          <EmptyState
            title="No protocols match these filters"
            description="Try a different category or clear your search query."
            action={
              hasFilters ? (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              ) : undefined
            }
          />
        }
      />
    </div>
  );
}
