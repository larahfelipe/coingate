'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { DataTable } from '@/components/data-table/data-table';
import { createDataColumnHelper } from '@/components/data-table/features';
import { ExternalLink } from '@/components/data/external-link';
import { FilterInput } from '@/components/data/filter-input';
import { PercentChange } from '@/components/data/percent-change';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import {
  formatCompactUsd,
  formatRatio,
  formatUsd,
  isFiniteNumber,
} from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type ProtocolTvl } from '@/types';

type RankedProtocol = ProtocolTvl & { rank: number; mcapToTvl: number | null };

const helper = createDataColumnHelper<RankedProtocol>();

const MAX_CHAINS_SHOWN = 3;
const ALL_CATEGORIES = '';

const createColumns = (chain: string | undefined) =>
  helper.columns([
    helper.accessor('rank', {
      header: '#',
      meta: { className: 'w-12 text-muted-foreground tabular' },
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
              showIcon={false}
              className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {row.original.name}
            </ExternalLink>

            <span className="truncate text-xs text-muted-foreground">
              {row.original.chains.slice(0, MAX_CHAINS_SHOWN).join(', ')}

              {row.original.chains.length > MAX_CHAINS_SHOWN &&
                ` +${row.original.chains.length - MAX_CHAINS_SHOWN}`}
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
      cell: ({ getValue }) => (
        <span title={formatUsd(getValue())}>
          {formatCompactUsd(getValue())}
        </span>
      ),
    }),
    helper.accessor((protocol) => protocol.change1d ?? undefined, {
      id: 'change1d',
      header: chain ? '1d (all chains)' : '1d',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right', label: '1d TVL change' },
      cell: ({ getValue }) => <PercentChange value={getValue()} />,
    }),
    helper.accessor((protocol) => protocol.change7d ?? undefined, {
      id: 'change7d',
      header: chain ? '7d (all chains)' : '7d',
      sortUndefined: 'last',
      sortDescFirst: true,
      meta: { align: 'right', label: '7d TVL change' },
      cell: ({ getValue }) => <PercentChange value={getValue()} />,
    }),
    helper.accessor((protocol) => protocol.mcapToTvl ?? undefined, {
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
const SEARCH_COLUMNS = ['name'];

export function ProtocolsTable({
  protocols,
  chain,
}: {
  protocols: ProtocolTvl[];
  chain?: string;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const deferredQuery = useDeferredValue(query.trim());
  const columns = useMemo(() => createColumns(chain), [chain]);

  const ranked = useMemo(
    () =>
      protocols.map((protocol, index) => ({
        ...protocol,
        rank: index + 1,
        mcapToTvl:
          isFiniteNumber(protocol.marketCap) && protocol.marketCap > 0
            ? protocol.marketCap / protocol.totalTvl
            : null,
      })),
    [protocols],
  );

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const protocol of protocols) {
      if (protocol.category)
        counts.set(protocol.category, (counts.get(protocol.category) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [protocols]);

  const data = useMemo(
    () =>
      category === ALL_CATEGORIES
        ? ranked
        : ranked.filter((protocol) => protocol.category === category),
    [ranked, category],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 px-5">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Category</span>

          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-9 cursor-pointer rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/15"
          >
            <option
              value={ALL_CATEGORIES}
            >{`All (${protocols.length})`}</option>

            {categories.map(([name, count]) => (
              <option key={name} value={name}>
                {`${name} (${count})`}
              </option>
            ))}
          </select>
        </label>

        <FilterInput
          value={query}
          onChange={setQuery}
          label="Filter protocols by name"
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
        getRowId={(protocol) => protocol.id}
        initialSorting={BY_TVL}
        globalFilter={deferredQuery}
        searchColumns={SEARCH_COLUMNS}
        empty={<EmptyState title="No protocols match these filters" />}
      />
    </div>
  );
}
