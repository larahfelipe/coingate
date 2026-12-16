import Link from 'next/link';
import { connection } from 'next/server';

import { Section } from '@/components/data/section';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { networkName } from '@/features/networks/network-nav';
import { SOURCES } from '@/lib/site';
import { oldestFetch } from '@/lib/utils';
import {
  getNewPools,
  getTopPools,
  getTrendingPools,
  isKnownNetwork,
} from '@/server/geckoterminal/api';
import { isNotFound } from '@/server/http';

import { type DexTab } from './dex-params';
import { toPoolListRow } from './pool-row';
import { PoolsTable } from './pools-table';

const loaders = {
  trending: getTrendingPools,
  new: getNewPools,
  top: getTopPools,
} as const;

const DESCRIPTIONS: Record<DexTab, string> = {
  trending: 'Ranked by GeckoTerminal’s trending algorithm.',
  new: 'Most recently created pools. New pools carry elevated risk; verify contracts before trading.',
  top: 'Pools with the most transactions in the last 24 hours.',
};

const TITLES: Record<DexTab, string> = {
  trending: 'Trending pools',
  new: 'New pools',
  top: 'Top pools',
};

const loadPools = async (network: string | undefined, tab: DexTab) => {
  if (network && !(await isKnownNetwork(network))) return null;
  try {
    return await (network
      ? loaders[tab](network)
      : tab === 'new'
        ? getNewPools()
        : getTrendingPools());
  } catch (error) {
    if (network && isNotFound(error)) return null;
    throw error;
  }
};

export async function PoolListSection({
  network,
  tab,
}: {
  network?: string;
  tab: DexTab;
}) {
  await connection();

  const [pools, name] = await Promise.all([
    loadPools(network, tab),
    network ? networkName(network).catch(() => null) : null,
  ]);

  if (!pools) {
    return (
      <EmptyState
        className="rounded-xl border bg-card"
        title="Network not found"
        description="GeckoTerminal does not track a network with this identifier."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/dex">Show all networks</Link>
          </Button>
        }
      />
    );
  }

  return (
    <Section
      title={
        name
          ? `${TITLES[tab]} on ${name}`
          : `${TITLES[tab]} across all networks`
      }
      description={DESCRIPTIONS[tab]}
      source={{
        name: 'GeckoTerminal',
        href: network
          ? SOURCES.GeckoTerminal.network(network)
          : SOURCES.GeckoTerminal.href,
      }}
      updatedAt={oldestFetch(pools)}
      contentClassName="p-0 pt-3"
    >
      <PoolsTable
        pools={pools.map(toPoolListRow)}
        label={TITLES[tab]}
        networkScoped={Boolean(network)}
      />
    </Section>
  );
}
