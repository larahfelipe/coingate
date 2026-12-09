import Link from 'next/link';
import { connection } from 'next/server';

import { PercentChange } from '@/components/data/percent-change';
import { Section } from '@/components/data/section';
import { Stat, StatList } from '@/components/data/stat';
import { EmptyState } from '@/components/data/states';
import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import {
  formatCompactUsd,
  formatInteger,
  formatPercent,
  formatUsd,
} from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { cn } from '@/lib/utils';
import {
  getChains,
  getDefiOverview,
  getProtocols,
} from '@/server/defillama/api';
import { chainParam } from '@/server/schema';

import { ChainsTable } from './chains-table';
import { ProtocolsTable } from './protocols-table';
import { TvlChart } from './tvl-chart';

const FEATURED_CHAINS = 10;

export const parseChain = (value: string | string[] | undefined) => {
  const result = chainParam.safeParse(value);
  return result.success ? result.data : undefined;
};

export async function resolveChain(chain: string | undefined) {
  if (!chain) return { status: 'all' } as const;
  await connection();
  const chains = await getChains();
  const match = chains.find(
    (item) => item.name.toLowerCase() === chain.toLowerCase(),
  );
  return match
    ? ({ status: 'chain', chain: match } as const)
    : ({ status: 'unknown' } as const);
}

const chipClass = (active: boolean) =>
  cn(
    'inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
    active
      ? 'border-foreground bg-foreground text-background'
      : 'bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground',
    'nav-pending:border-foreground nav-pending:bg-foreground nav-pending:text-background nav-superseded:border-border nav-superseded:bg-card nav-superseded:text-muted-foreground',
  );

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
    <nav
      aria-label="Filter by chain"
      data-nav-group
      className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:-mx-6 sm:px-6"
    >
      <ul className="flex gap-2 pb-0.5">
        <li>
          <Link
            href="/defi"
            scroll={false}
            aria-current={!active ? 'page' : undefined}
            className={chipClass(!active)}
          >
            All chains
            <NavPendingMarker />
          </Link>
        </li>

        {chips.map((chain) => (
          <li key={chain.name}>
            <Link
              href={`/defi?chain=${encodeURIComponent(chain.name)}`}
              scroll={false}
              aria-current={chain.name === active ? 'page' : undefined}
              className={chipClass(chain.name === active)}
            >
              {chain.name}

              <NavPendingMarker />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export async function DefiOverviewSection({ chain }: { chain?: string }) {
  await connection();
  const overview = await getDefiOverview(chain);
  const chainStats = chain
    ? overview.chains.find((item) => item.name === chain)
    : undefined;
  const title = chain ? `${chain} TVL` : 'Total value locked in DeFi';

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="DeFi summary"
        className="rounded-xl border bg-card p-5"
      >
        <StatList>
          <Stat
            label={chain ? `${chain} TVL` : 'Total DeFi TVL'}
            hint="Latest daily value of assets deposited in DeFi protocols, as tracked by DefiLlama. Excludes liquid staking and double-counted TVL."
            value={
              <span title={formatUsd(overview.totalTvl)}>
                {formatCompactUsd(overview.totalTvl)}
              </span>
            }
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
            contentClassName="p-0 pt-3 max-h-[26rem] overflow-y-auto"
          >
            <ChainsTable chains={overview.chains} />
          </Section>
        )}
      </div>
    </div>
  );
}

export async function ProtocolsSection({ chain }: { chain?: string }) {
  await connection();
  const protocols = await getProtocols(chain);

  return (
    <Section
      title={chain ? `Top protocols on ${chain}` : 'Top protocols'}
      description={
        chain
          ? `Ranked by TVL on ${chain}. 1d and 7d changes and Mcap/TVL refer to each protocol’s TVL across all chains.`
          : 'Ranked by TVL across all chains. Centralized exchanges are excluded.'
      }
      source={{ name: 'DefiLlama', href: SOURCES.DefiLlama.href }}
      contentClassName="p-0 pt-3"
    >
      <ProtocolsTable protocols={protocols} chain={chain} />
    </Section>
  );
}
