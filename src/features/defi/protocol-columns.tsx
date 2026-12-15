'use client';

import {
  createDataColumnHelper,
  numericValue,
} from '@/components/data-table/features';
import { CompactUsd } from '@/components/data/compact-usd';
import { ExternalLink } from '@/components/data/external-link';
import { PercentChange } from '@/components/data/percent-change';
import { TokenIcon } from '@/components/data/token-icon';
import { formatRatio } from '@/lib/format';
import { SOURCES } from '@/lib/site';

export type ProtocolRow = {
  id: string;
  rank: number;
  name: string;
  slug: string;
  logo: string | null;
  category: string | null;
  topChains: string[];
  extraChains: number;
  chainsSearch: string;
  tvl: number;
  change1d: number | null;
  change7d: number | null;
  mcapToTvl: number | null;
};

const helper = createDataColumnHelper<ProtocolRow>();

export const createProtocolColumns = (chain: string | undefined) =>
  helper.columns([
    helper.accessor('rank', {
      header: '#',
      meta: { className: 'w-12 text-muted-foreground tabular', label: 'Rank' },
    }),
    helper.accessor('name', {
      header: 'Protocol',
      sortFn: 'text',
      meta: { className: 'min-w-48 sm:min-w-52' },
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <TokenIcon src={row.original.logo} name={row.original.name} />

          <div className="flex max-w-44 min-w-0 flex-col sm:max-w-64">
            <ExternalLink
              href={SOURCES.DefiLlama.protocol(row.original.slug)}
              className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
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
