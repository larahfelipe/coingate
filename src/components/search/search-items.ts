import {
  ArrowLeftRight,
  Building2,
  Coins,
  Droplets,
  Landmark,
  Layers,
  type LucideIcon,
} from 'lucide-react';

import { formatCompactUsd } from '@/lib/format';
import { coinHref, dexPoolHref, exchangeHref } from '@/lib/routes';
import { NAV_ITEMS } from '@/lib/site';
import { type SearchResults } from '@/types';

export type SearchResponse = SearchResults & { partial: boolean };

export type SearchResultItem = {
  key: string;
  group: string;
  href: string;
  title: string;
  subtitle?: string;
  meta?: string;
  image?: string | null;
  icon?: LucideIcon;
};

export type SearchResultGroup = {
  group: string;
  items: { item: SearchResultItem; index: number }[];
};

const NAV_ICONS: Record<string, LucideIcon> = {
  '/coins': Coins,
  '/categories': Layers,
  '/exchanges': Building2,
  '/dex': ArrowLeftRight,
  '/pools': Droplets,
  '/defi': Landmark,
};

export const NAVIGATION_ITEMS: SearchResultItem[] = NAV_ITEMS.map(
  ({ href, label }) => ({
    key: `nav:${href}`,
    group: 'Go to',
    href,
    title: label,
    icon: NAV_ICONS[href],
  }),
);

export const toSearchItems = (
  data: SearchResponse | undefined,
): SearchResultItem[] => [
  ...(data?.coins ?? []).map((coin) => ({
    key: `coin:${coin.id}`,
    group: 'Coins',
    href: coinHref(coin.id),
    title: coin.name,
    subtitle: coin.symbol,
    meta: coin.rank ? `#${coin.rank}` : undefined,
    image: coin.image,
  })),
  ...(data?.exchanges ?? []).map((exchange) => ({
    key: `exchange:${exchange.id}`,
    group: 'Exchanges',
    href: exchangeHref(exchange.id),
    title: exchange.name,
    image: exchange.image,
  })),
  ...(data?.pools ?? []).map((pool) => ({
    key: `pool:${pool.id}`,
    group: 'DEX pools',
    href: dexPoolHref(pool.network, pool.address),
    title: pool.name,
    subtitle: `${pool.dexName} · ${pool.networkName}`,
    meta: pool.liquidityUsd
      ? `${formatCompactUsd(pool.liquidityUsd)} liq.`
      : undefined,
  })),
];

export function groupSearchItems(
  items: SearchResultItem[],
): SearchResultGroup[] {
  const groups: SearchResultGroup[] = [];
  for (let index = 0; index < items.length; index++) {
    const item = items[index]!;
    const current = groups.at(-1);
    if (current && current.group === item.group) {
      current.items.push({ item, index });
    } else {
      groups.push({ group: item.group, items: [{ item, index }] });
    }
  }
  return groups;
}
