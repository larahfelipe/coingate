import Link from 'next/link';
import { connection } from 'next/server';

import { cn } from '@/lib/utils';
import { getNetworks, getTrendingPools } from '@/server/geckoterminal/api';

import { dexHref, type DexTab } from './dex-params';
import { NetworkMenu } from './network-menu';

const FEATURED_COUNT = 8;

const chipClass = (active: boolean) =>
  cn(
    'inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
    active
      ? 'border-foreground bg-foreground text-background'
      : 'bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground',
  );

export async function NetworkNav({
  active,
  tab,
}: {
  active?: string;
  tab: DexTab;
}) {
  await connection();
  const [networks, trending] = await Promise.all([
    getNetworks(),
    getTrendingPools().catch(() => []),
  ]);

  const activity = new Map<string, number>();
  for (const pool of trending)
    activity.set(pool.network.id, (activity.get(pool.network.id) ?? 0) + 1);

  const byId = new Map(networks.map((network) => [network.id, network]));
  const featured = [...activity.entries()]
    .sort((a, b) => b[1] - a[1])
    .flatMap(([id]) => byId.get(id) ?? [])
    .slice(0, FEATURED_COUNT);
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
            href={dexHref({ tab: tab === 'top' ? 'trending' : tab })}
            aria-current={!active ? 'page' : undefined}
            className={chipClass(!active)}
          >
            All networks
          </Link>
        </li>

        {chips.map((network) => (
          <li key={network.id}>
            <Link
              href={dexHref({ network: network.id, tab: tab })}
              aria-current={network.id === active ? 'page' : undefined}
              className={chipClass(network.id === active)}
            >
              {network.name}
            </Link>
          </li>
        ))}

        <li>
          <NetworkMenu networks={networks} active={active} tab={tab} />
        </li>
      </ul>
    </nav>
  );
}

export async function networkName(id: string) {
  const networks = await getNetworks();
  return networks.find((network) => network.id === id)?.name ?? null;
}
