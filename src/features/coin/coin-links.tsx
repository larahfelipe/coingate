import { connection } from 'next/server';

import {
  BookOpen,
  Code,
  FileText,
  Globe,
  type LucideIcon,
  MessagesSquare,
  Search,
} from 'lucide-react';

import { CopyButton } from '@/components/data/copy-button';
import { ExternalLink } from '@/components/data/external-link';
import { Section } from '@/components/data/section';
import { shortenAddress } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { getNetworks } from '@/server/geckoterminal/api';
import { type CoinDetail } from '@/types';

const MAX_LINKS_PER_GROUP = 4;
const INITIAL_CONTRACTS = 5;

const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const humanize = (id: string) =>
  id
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

type LinkEntry = { href: string; text: string };

const uniqueByHref = (entries: LinkEntry[]) => {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.href)) return false;
    seen.add(entry.href);
    return true;
  });
};

type LinkGroup = {
  label: string;
  icon: LucideIcon;
  links: LinkEntry[];
};

const linkGroups = ({ links }: CoinDetail): LinkGroup[] =>
  [
    {
      label: 'Website',
      icon: Globe,
      links: uniqueByHref(
        links.homepage.map((href) => ({ href, text: hostname(href) })),
      ),
    },
    {
      label: 'Whitepaper',
      icon: FileText,
      links: links.whitepaper
        ? [{ href: links.whitepaper, text: 'Whitepaper' }]
        : [],
    },
    {
      label: 'Explorers',
      icon: Search,
      links: uniqueByHref(
        links.explorers.map((href) => ({ href, text: hostname(href) })),
      ),
    },
    {
      label: 'Community',
      icon: MessagesSquare,
      links: uniqueByHref([
        ...(links.twitter ? [{ href: links.twitter, text: 'X' }] : []),
        ...(links.telegram ? [{ href: links.telegram, text: 'Telegram' }] : []),
        ...(links.reddit ? [{ href: links.reddit, text: 'Reddit' }] : []),
        ...[...links.chats, ...links.forums].map((href) => ({
          href,
          text: hostname(href),
        })),
      ]),
    },
    {
      label: 'Announcements',
      icon: BookOpen,
      links: uniqueByHref(
        links.announcements.map((href) => ({
          href,
          text: hostname(href),
        })),
      ),
    },
    {
      label: 'Source code',
      icon: Code,
      links: uniqueByHref(
        links.repositories.map((href) => ({ href, text: hostname(href) })),
      ),
    },
  ].filter((group) => group.links.length > 0);

export function CoinLinks({ coin }: { coin: CoinDetail }) {
  const groups = linkGroups(coin);
  if (!groups.length) return null;

  return (
    <Section
      title="Links"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
      contentClassName="pt-3"
    >
      <dl className="flex flex-col gap-3 text-sm">
        {groups.map(({ label, icon: Icon, links }) => (
          <div key={label} className="flex items-start justify-between gap-4">
            <dt className="flex shrink-0 items-center gap-2 py-1 text-muted-foreground">
              <Icon className="size-3.5" aria-hidden="true" />

              {label}
            </dt>

            <dd className="flex min-w-0 flex-wrap justify-end gap-1.5">
              {links.slice(0, MAX_LINKS_PER_GROUP).map((link) => (
                <ExternalLink
                  key={link.href}
                  href={link.href}
                  showIcon={false}
                  title={link.href}
                  className="max-w-44 rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground outline-none hover:bg-accent hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <span className="truncate">{link.text}</span>
                </ExternalLink>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function ContractRow({
  networkName,
  address,
}: {
  networkName: string;
  address: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="truncate text-muted-foreground">{networkName}</span>

      <span className="flex shrink-0 items-center gap-1">
        <code
          title={address}
          className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs"
        >
          {shortenAddress(address, 5)}
        </code>

        <CopyButton
          value={address}
          label={`Copy ${networkName} contract address`}
        />
      </span>
    </li>
  );
}

export async function CoinContracts({ coin }: { coin: CoinDetail }) {
  if (!coin.platforms.length) return null;

  await connection();
  const networks = await getNetworks().catch(() => []);
  const names = new Map(
    networks.flatMap((network) =>
      network.coingeckoPlatformId
        ? [[network.coingeckoPlatformId, network.name]]
        : [],
    ),
  );

  const items = coin.platforms.map((platform) => ({
    key: `${platform.platformId}:${platform.address}`,
    networkName:
      names.get(platform.platformId) ?? humanize(platform.platformId),
    address: platform.address,
  }));

  const primary = items.slice(0, INITIAL_CONTRACTS);
  const overflow = items.slice(INITIAL_CONTRACTS);

  return (
    <Section
      title="Contracts"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
      contentClassName="pt-3"
    >
      <ul className="flex flex-col gap-2.5 text-sm">
        {primary.map((item) => (
          <ContractRow
            key={item.key}
            networkName={item.networkName}
            address={item.address}
          />
        ))}
      </ul>

      {overflow.length > 0 && (
        <details className="group mt-3 border-t pt-2.5">
          <summary className="w-fit cursor-pointer list-none text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50">
            <span className="group-open:hidden">
              {`Show all ${items.length} contracts (+${overflow.length})`}
            </span>

            <span className="hidden group-open:inline">
              Show fewer contracts
            </span>
          </summary>

          <ul className="mt-2.5 flex flex-col gap-2.5 text-sm">
            {overflow.map((item) => (
              <ContractRow
                key={item.key}
                networkName={item.networkName}
                address={item.address}
              />
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}

export function CoinCommunity({ coin }: { coin: CoinDetail }) {
  const rawUp = coin.sentimentUpPercentage;
  if (rawUp === null) return null;
  const up = Math.min(100, Math.max(0, rawUp));
  const down = Math.max(0, 100 - up);

  return (
    <Section
      title="Community sentiment"
      description="Share of bullish and bearish votes from CoinGecko users"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
      contentClassName="pt-3"
    >
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-sm font-medium tabular">
          <span className="text-up">{`${up.toFixed(0)}% bullish`}</span>

          <span className="text-down">{`${down.toFixed(0)}% bearish`}</span>
        </div>

        <div
          role="img"
          aria-label={`${up.toFixed(0)}% of votes are bullish and ${down.toFixed(0)}% are bearish`}
          className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted"
        >
          {up > 0 && <div className="bg-up" style={{ flexGrow: up }} />}

          {down > 0 && <div className="bg-down" style={{ flexGrow: down }} />}
        </div>
      </div>
    </Section>
  );
}
