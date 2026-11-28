import Link from 'next/link';
import { connection } from 'next/server';

import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';
import { getNetworks, getTrendingPools } from '@/server/geckoterminal/api';

import { NetworkMenu } from './network-menu';

const FEATURED_COUNT = 8;

const chipClass = (active: boolean) =>
  cn(
    'inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
    active
      ? 'border-foreground bg-foreground text-background'
      : 'bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground',
  );

export async function rankedNetworks() {
  const [networks, trending] = await Promise.all([
    getNetworks(),
    getTrendingPools().catch(() => []),
  ]);

  const activity = new Map<string, number>();
  for (const pool of trending)
    activity.set(pool.network.id, (activity.get(pool.network.id) ?? 0) + 1);

  const byId = new Map(networks.map((network) => [network.id, network]));
  const mostActive = [...activity.entries()]
    .sort((a, b) => b[1] - a[1])
    .flatMap(([id]) => byId.get(id) ?? []);

  return { networks, byId, mostActive };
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
  const { networks, byId, mostActive } = await rankedNetworks();

  const featured = mostActive.slice(0, FEATURED_COUNT);
  const current = active ? byId.get(active) : undefined;
  const chips =
    current && !featured.includes(current) ? [current, ...featured] : featured;

  return (
    <nav
      aria-label="Filter by network"
      className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:-mx-6 sm:px-6"
    >
      <ul className="flex items-center gap-2 pb-0.5">
        <li>
          <Link
            href={hrefFor()}
            aria-current={!active ? 'page' : undefined}
            className={chipClass(!active)}
          >
            {allLabel}
          </Link>
        </li>

        {chips.map((network) => (
          <li key={network.id}>
            <Link
              href={hrefFor(network.id)}
              aria-current={network.id === active ? 'page' : undefined}
              className={chipClass(network.id === active)}
            >
              {network.name}
            </Link>
          </li>
        ))}

        <li>
          <NetworkMenu
            links={networks.map(({ id, name }) => ({
              id,
              name,
              href: hrefFor(id),
            }))}
            active={active}
          />
        </li>
      </ul>
    </nav>
  );
}

export async function networkName(id: string) {
  const networks = await getNetworks();
  return networks.find((network) => network.id === id)?.name ?? null;
}

export function NetworkNavSkeleton() {
  return (
    <div className="flex gap-2 overflow-hidden" aria-hidden="true">
      {Array.from({ length: FEATURED_COUNT }, (_, index) => (
        <Skeleton key={index} className="h-8 w-24 shrink-0 rounded-full" />
      ))}
    </div>
  );
}
