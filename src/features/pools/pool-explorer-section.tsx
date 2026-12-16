import Link from 'next/link';
import { connection } from 'next/server';

import { ChevronDown } from 'lucide-react';

import { Pager, PastLastPage } from '@/components/data/pager';
import { Section } from '@/components/data/section';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import {
  mostActiveNetworks,
  networkName,
} from '@/features/networks/network-nav';
import { SOURCES } from '@/lib/site';
import { oldestFetch } from '@/lib/utils';
import {
  getPoolsByVolume,
  isKnownNetwork,
  MAX_POOL_PAGES,
  POOLS_PAGE_SIZE,
} from '@/server/geckoterminal/api';
import { isNotFound, UpstreamError } from '@/server/http';
import { type Pool } from '@/types';

import { PoolExplorerTable } from './pool-explorer-table';
import { poolsHref, TVL_FLOORS } from './pool-links';
import { toExplorerPoolRow } from './pool-metrics';
import { type PoolsParams } from './pools-params';

const MERGED_NETWORKS = 5;

const loadNetworkPools = async (network: string, page: number) => {
  if (!(await isKnownNetwork(network))) return null;
  try {
    return await getPoolsByVolume(network, page);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
};

const loadMostActivePools = async () => {
  const networks = (await mostActiveNetworks()).slice(0, MERGED_NETWORKS);
  if (!networks.length) {
    throw new UpstreamError(
      'GeckoTerminal',
      'no active networks to rank pools from',
    );
  }

  const results = await Promise.allSettled(
    networks.map(({ id }) => getPoolsByVolume(id)),
  );
  const pools = results.flatMap((result) =>
    result.status === 'fulfilled' ? result.value : [],
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (!pools.length && failure) throw failure.reason;

  return {
    pools,
    networks: networks.filter(
      (_, index) => results[index]?.status === 'fulfilled',
    ),
  };
};

function MethodNote() {
  return (
    <div className="flex flex-col gap-1.5 border-t px-5 py-3 text-xs leading-relaxed text-muted-foreground">
      <p>
        <span className="font-medium text-foreground">How estimates work:</span>

        {
          ' est. 24h fees = 24h volume × fee tier; est. fee APR = est. 24h fees × 365 ÷ TVL.'
        }
      </p>

      <details className="group">
        <summary className="inline-flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm font-medium text-foreground/80 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Read methodology & caveats</span>

          <span className="hidden group-open:inline">Hide caveats</span>

          <ChevronDown
            className="size-3.5 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <p className="mt-1.5">
          Both use GeckoTerminal’s figures and the full fee tier, which its pool
          lists give only in the pool name. Some DEXes keep part of each swap
          fee for the protocol or its token holders, so liquidity providers can
          receive less. Token incentives are excluded, and fees are assumed to
          be shared across all of the pool’s liquidity. Concentrated liquidity
          positions earn differently; for supported Uniswap V3 pools, open the
          pool to estimate a specific price range. Past volume does not predict
          future earnings.
        </p>
      </details>
    </div>
  );
}

export async function PoolExplorerSection({ network, page, tvl }: PoolsParams) {
  await connection();

  const floorConfig = TVL_FLOORS[tvl];
  const floor = floorConfig.value;
  const meetsFloor = (pool: Pool) =>
    floor === 0 || (pool.liquidityUsd ?? 0) >= floor;

  if (!network) {
    const { pools, networks } = await loadMostActivePools();
    const visible = pools.filter(meetsFloor);
    const floorSummary =
      floor > 0
        ? ` Showing ${visible.length} of ${pools.length} meeting ${floorConfig.label} TVL.`
        : '';

    return (
      <Section
        title="Highest-volume pools on the most active networks"
        description={`Top ${POOLS_PAGE_SIZE} pools by 24h volume on each of ${networks.map((item) => item.name).join(', ')}.${floorSummary}`}
        source={{ name: 'GeckoTerminal' }}
        updatedAt={oldestFetch(pools)}
        contentClassName="p-0 pt-3"
      >
        <PoolExplorerTable
          pools={visible.map(toExplorerPoolRow)}
          label="Highest-volume liquidity pools"
          emptyDescription="Lower the minimum TVL or pick a network to see more pools."
        />

        <MethodNote />
      </Section>
    );
  }

  const [pools, name] = await Promise.all([
    loadNetworkPools(network, page),
    networkName(network).catch(() => null),
  ]);

  if (!pools) {
    return (
      <EmptyState
        className="rounded-xl border bg-card"
        title="Network not found"
        description="GeckoTerminal does not track a network with this identifier."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={poolsHref({ tvl })}>Show the most active networks</Link>
          </Button>
        }
      />
    );
  }

  if (!pools.length) {
    return page > 1 ? (
      <PastLastPage
        title={`No more pools on ${name ?? network}`}
        firstPageHref={poolsHref({ network, tvl })}
      />
    ) : (
      <EmptyState
        className="rounded-xl border bg-card"
        title="No pools listed"
        description={`GeckoTerminal lists no pools on ${name ?? network}.`}
      />
    );
  }

  const first = (page - 1) * POOLS_PAGE_SIZE + 1;
  const hasNext = pools.length === POOLS_PAGE_SIZE && page < MAX_POOL_PAGES;
  const visible = pools.filter(meetsFloor);
  const floorSummary =
    floor > 0
      ? ` ${visible.length} of ${pools.length} meet ${floorConfig.label} TVL.`
      : '';

  return (
    <div className="flex flex-col gap-4">
      <Section
        title={`Highest-volume pools on ${name ?? network}`}
        description={`Pools ranked ${first}–${first + pools.length - 1} by 24h volume.${floorSummary}`}
        source={{
          name: 'GeckoTerminal',
          href: SOURCES.GeckoTerminal.network(network),
        }}
        updatedAt={oldestFetch(pools)}
        contentClassName="p-0 pt-3"
      >
        <PoolExplorerTable
          pools={visible.map(toExplorerPoolRow)}
          label={`Highest-volume liquidity pools on ${name ?? network}`}
          emptyDescription="None of the pools on this page meet the minimum TVL. Lower it or go to the next page."
          networkScoped
        />

        <MethodNote />
      </Section>

      {(page > 1 || hasNext) && (
        <Pager
          page={page}
          hasNext={hasNext}
          href={(target) => poolsHref({ network, page: target, tvl })}
          label="Pool pages"
        />
      )}
    </div>
  );
}
