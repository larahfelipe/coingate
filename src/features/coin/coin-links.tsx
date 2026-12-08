import { connection } from 'next/server';

import {
  type LucideIcon,
  BookOpen,
  Code,
  FileText,
  Globe,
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

type LinkGroup = {
  label: string;
  icon: LucideIcon;
  links: { href: string; text: string }[];
};

const linkGroups = ({ links }: CoinDetail): LinkGroup[] =>
  [
    {
      label: 'Website',
      icon: Globe,
      links: links.homepage.map((href) => ({ href, text: hostname(href) })),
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
      links: links.explorers.map((href) => ({ href, text: hostname(href) })),
    },
    {
      label: 'Community',
      icon: MessagesSquare,
      links: [
        ...(links.twitter ? [{ href: links.twitter, text: 'X' }] : []),
        ...(links.telegram ? [{ href: links.telegram, text: 'Telegram' }] : []),
        ...(links.reddit ? [{ href: links.reddit, text: 'Reddit' }] : []),
        ...[...links.chats, ...links.forums].map((href) => ({
          href,
          text: hostname(href),
        })),
      ],
    },
    {
      label: 'Announcements',
      icon: BookOpen,
      links: links.announcements.map((href) => ({
        href,
        text: hostname(href),
      })),
    },
    {
      label: 'Source code',
      icon: Code,
      links: links.repositories.map((href) => ({ href, text: hostname(href) })),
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
                  className="max-w-44 rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground hover:bg-accent hover:no-underline"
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

  return (
    <Section
      title="Contracts"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
      contentClassName="pt-3"
    >
      <ul className="flex flex-col gap-2.5 text-sm">
        {coin.platforms.map((platform) => (
          <li
            key={`${platform.platformId}:${platform.address}`}
            className="flex items-center justify-between gap-3"
          >
            <span className="truncate text-muted-foreground">
              {names.get(platform.platformId) ?? humanize(platform.platformId)}
            </span>

            <span className="flex items-center gap-1">
              <code
                title={platform.address}
                className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs"
              >
                {shortenAddress(platform.address, 5)}
              </code>

              <CopyButton
                value={platform.address}
                label={`Copy ${coin.name} contract address`}
              />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function CoinCommunity({ coin }: { coin: CoinDetail }) {
  const up = coin.sentimentUpPercentage;
  if (up === null) return null;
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
          className="flex h-1.5 gap-0.5"
        >
          <div className="rounded-l-full bg-up" style={{ flexGrow: up }} />

          <div className="rounded-r-full bg-down" style={{ flexGrow: down }} />
        </div>
      </div>
    </Section>
  );
}
