import { connection } from 'next/server';

import {
  FilterChipBar,
  FilterChipBarSkeleton,
  FilterChipLink,
} from '@/components/data/filter-chips';
import { getNetworks, getTrendingPools } from '@/server/geckoterminal/api';
import { type Pool } from '@/types';

import { NetworkMenu } from './network-menu';

const FEATURED_COUNT = 8;
const FALLBACK_NETWORK_IDS = [
  'eth',
  'solana',
  'base',
  'arbitrum',
  'bsc',
  'polygon_pos',
  'optimism',
  'avax',
] as const;

export async function mostActiveNetworks(): Promise<Pool['network'][]> {
  const trending = await getTrendingPools().catch(() => []);

  const activity = new Map<
    string,
    { network: Pool['network']; pools: number }
  >();
  for (const { network } of trending) {
    const entry = activity.get(network.id);
    activity.set(network.id, { network, pools: (entry?.pools ?? 0) + 1 });
  }

  return [...activity.values()]
    .sort((a, b) => b.pools - a.pools)
    .map(({ network }) => network);
}

export async function NetworkNav({
  active,
  allLabel = 'All networks',
  hrefFor,
}: {
  active?: string;
  allLabel?: string;
  hrefFor: (network?: string) => string;
}) {
  await connection();
  const [networks, mostActive] = await Promise.all([
    getNetworks(),
    mostActiveNetworks(),
  ]);

  const byId = new Map(networks.map((network) => [network.id, network]));
  let featured: { id: string; name: string }[] = mostActive
    .filter((network) => byId.has(network.id))
    .slice(0, FEATURED_COUNT);

  if (featured.length === 0) {
    const preferred = FALLBACK_NETWORK_IDS.flatMap((id) => {
      const match = byId.get(id);
      return match ? [match] : [];
    });
    featured = (preferred.length > 0 ? preferred : networks).slice(
      0,
      FEATURED_COUNT,
    );
  }

  const activeLower = active?.toLowerCase();
  const current = activeLower ? byId.get(activeLower) : undefined;
  const chips =
    current && !featured.some((network) => network.id === current.id)
      ? [current, ...featured]
      : featured;

  return (
    <FilterChipBar
      label="Filter by network"
      trailing={
        <NetworkMenu
          links={networks.map(({ id, name }) => ({
            id,
            name,
            href: hrefFor(id),
          }))}
          active={active}
          resetHref={hrefFor()}
          resetLabel={allLabel}
        />
      }
    >
      <li>
        <FilterChipLink href={hrefFor()} active={!active}>
          {allLabel}
        </FilterChipLink>
      </li>

      {chips.map((network) => (
        <li key={network.id}>
          <FilterChipLink
            href={hrefFor(network.id)}
            active={network.id === active}
          >
            {network.name}
          </FilterChipLink>
        </li>
      ))}
    </FilterChipBar>
  );
}

export async function networkName(id: string) {
  const normalized = id.toLowerCase();
  const networks = await getNetworks();
  return (
    networks.find((network) => network.id.toLowerCase() === normalized)?.name ??
    null
  );
}

export function NetworkNavSkeleton() {
  return <FilterChipBarSkeleton count={FEATURED_COUNT} />;
}
