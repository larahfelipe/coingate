import Link from 'next/link';
import { connection } from 'next/server';

import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';
import { getNetworks, getTrendingPools } from '@/server/geckoterminal/api';
import { type Pool } from '@/types';

import { NetworkMenu } from './network-menu';

const FEATURED_COUNT = 8;

const chipClass = (active: boolean) =>
  cn(
    'inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
    active
      ? 'border-foreground bg-foreground text-background'
      : 'bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground',
    'nav-pending:border-foreground nav-pending:bg-foreground nav-pending:text-background nav-superseded:border-border nav-superseded:bg-card nav-superseded:text-muted-foreground',
  );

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

  const known = new Set(networks.map((network) => network.id));
  const featured = mostActive
    .filter((network) => known.has(network.id))
    .slice(0, FEATURED_COUNT);
  const current = networks.find((network) => network.id === active);
  const chips =
    current && !featured.some((network) => network.id === current.id)
      ? [current, ...featured]
      : featured;

  return (
    <nav
      aria-label="Filter by network"
      data-nav-group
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

            <NavPendingMarker />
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

              <NavPendingMarker />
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
