import { connection } from 'next/server';

import { CompactUsd } from '@/components/data/compact-usd';
import { FilterChipBar, FilterChipLink } from '@/components/data/filter-chips';
import { FilterOverflowMenu } from '@/components/data/filter-overflow-menu';
import { PercentChange } from '@/components/data/percent-change';
import { Section } from '@/components/data/section';
import { Stat, StatList } from '@/components/data/stat';
import { EmptyState } from '@/components/data/states';
import { formatInteger, formatPercent, isFiniteNumber } from '@/lib/format';
import { defiHref } from '@/lib/routes';
import { SOURCES } from '@/lib/site';
import { cn } from '@/lib/utils';
import {
  getChains,
  getDefiOverview,
  getProtocols,
} from '@/server/defillama/api';
import { chainParam } from '@/server/schema';

import { type ChainRow, ChainsTable } from './chains-table';
import { type ProtocolRow } from './protocol-columns';
import { ProtocolsTable } from './protocols-table';
import { TvlChart } from './tvl-chart';

const FEATURED_CHAINS = 10;
const TOP_CHAINS_LIMIT = 30;
const MAX_CHAINS_SHOWN = 3;

export type ParsedChainParam =
  { provided: false } | { provided: true; value: string | null };

export const parseChainParam = (
  value: string | string[] | undefined,
): ParsedChainParam => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw.trim() === '') return { provided: false };
  const result = chainParam.safeParse(raw);
  return { provided: true, value: result.success ? result.data : null };
};

export async function resolveChain(parsed: ParsedChainParam) {
  if (!parsed.provided) return { status: 'all' } as const;
  if (!parsed.value) return { status: 'unknown' } as const;
  await connection();
  const chains = await getChains();
  const target = parsed.value.toLowerCase();
  const match = chains.find((item) => item.name.toLowerCase() === target);
  return match
    ? ({ status: 'chain', chain: match } as const)
    : ({ status: 'unknown' } as const);
}

export async function ChainNav({ active }: { active?: string }) {
  await connection();
  const chains = await getChains();
  const featured = chains.slice(0, FEATURED_CHAINS);
  const current = active
    ? chains.find((chain) => chain.name === active)
    : undefined;
  const chips =
    current && !featured.includes(current) ? [current, ...featured] : featured;

  return (
    <FilterChipBar
      label="Filter by chain"
      trailing={
        <FilterOverflowMenu
          items={chains.map(({ name }) => ({
            id: name,
            name,
            href: defiHref(name),
          }))}
          active={active}
          triggerLabel={`All ${chains.length} chains`}
          shortTriggerLabel={`All (${chains.length})`}
          heading="Chains"
          searchPlaceholder="Search chains…"
          emptyLabel="No chains match your search."
          resetHref="/defi"
          resetLabel="All chains"
        />
      }
    >
      <li>
        <FilterChipLink href="/defi" active={!active}>
          All chains
        </FilterChipLink>
      </li>

      {chips.map((chain) => (
        <li key={chain.name}>
          <FilterChipLink
            href={defiHref(chain.name)}
            active={chain.name === active}
          >
            {chain.name}
          </FilterChipLink>
        </li>
      ))}
    </FilterChipBar>
  );
}

export async function DefiOverviewSection({ chain }: { chain?: string }) {
  await connection();
  const overview = await getDefiOverview(chain);
  const chainStats = chain
    ? overview.chains.find((item) => item.name === chain)
    : undefined;
  const title = chain ? `${chain} TVL` : 'Total value locked in DeFi';
  const topChains: ChainRow[] = chain
    ? []
    : overview.chains.slice(0, TOP_CHAINS_LIMIT).map((item, index) => ({
        rank: index + 1,
        name: item.name,
        tvl: item.tvl,
        tokenSymbol: item.tokenSymbol,
        share: item.share,
      }));

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="DeFi summary"
        className="rounded-xl border bg-card p-5"
      >
        <StatList className="sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label={chain ? `${chain} TVL` : 'Total DeFi TVL'}
            hint="Latest daily value of assets deposited in DeFi protocols, as tracked by DefiLlama. Excludes liquid staking and double-counted TVL."
            value={<CompactUsd value={overview.totalTvl} />}
          />

          <Stat
            label="1d change"
            hint="Calculated: change from the previous daily value in DefiLlama’s TVL history."
            value={<PercentChange value={overview.change1d} />}
          />

          <Stat
            label="7d change"
            hint="Calculated: change from the daily value 7 days earlier in DefiLlama’s TVL history."
            value={<PercentChange value={overview.change7d} />}
          />

          {chainStats ? (
            <Stat
              label="Share of DeFi TVL"
              hint="Calculated: this chain’s current TVL ÷ the sum of all chains’ current TVL on DefiLlama."
              value={formatPercent(chainStats.share)}
            />
          ) : (
            <Stat
              label="Chains with TVL"
              value={formatInteger(overview.chains.length)}
            />
          )}
        </StatList>
      </section>

      <div
        className={cn(
          'grid gap-6',
          !chain && 'xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]',
        )}
      >
        <Section
          title={title}
          description="Daily values from DefiLlama’s TVL history"
          source={{
            name: 'DefiLlama',
            href: chain
              ? SOURCES.DefiLlama.chain(chain)
              : SOURCES.DefiLlama.chains,
          }}
          updatedAt={overview.fetchedAt}
        >
          {overview.history.length > 1 ? (
            <TvlChart history={overview.history} label={`${title} in USD`} />
          ) : (
            <EmptyState title="No TVL history reported" />
          )}
        </Section>

        {!chain && (
          <Section
            title="Top chains"
            description="Current TVL and its share of the sum across all chains"
            source={{ name: 'DefiLlama', href: SOURCES.DefiLlama.chains }}
            contentClassName="p-0 pt-3"
          >
            <ChainsTable chains={topChains} />
          </Section>
        )}
      </div>
    </div>
  );
}

export async function ProtocolsSection({ chain }: { chain?: string }) {
  await connection();
  const { protocols, fetchedAt } = await getProtocols(chain);
  const rows: ProtocolRow[] = protocols.map((protocol, index) => ({
    id: protocol.id,
    rank: index + 1,
    name: protocol.name,
    slug: protocol.slug,
    logo: protocol.logo,
    category: protocol.category,
    topChains: protocol.chains.slice(0, MAX_CHAINS_SHOWN),
    extraChains: Math.max(0, protocol.chains.length - MAX_CHAINS_SHOWN),
    chainsSearch: protocol.chains.join(' ').toLowerCase(),
    tvl: protocol.tvl,
    change1d: protocol.change1d,
    change7d: protocol.change7d,
    mcapToTvl:
      isFiniteNumber(protocol.marketCap) &&
      protocol.marketCap > 0 &&
      protocol.totalTvl > 0
        ? protocol.marketCap / protocol.totalTvl
        : null,
  }));

  return (
    <Section
      title={chain ? `Top protocols on ${chain}` : 'Top protocols'}
      description={
        chain
          ? `Ranked by TVL on ${chain}. 1d and 7d changes and Mcap/TVL refer to each protocol’s TVL across all chains.`
          : 'Ranked by TVL across all chains. Centralized exchanges are excluded.'
      }
      source={{ name: 'DefiLlama', href: SOURCES.DefiLlama.href }}
      updatedAt={fetchedAt}
      contentClassName="p-0 pt-3"
    >
      <ProtocolsTable protocols={rows} chain={chain} />
    </Section>
  );
}
