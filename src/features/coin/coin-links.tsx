import {
  BookOpen,
  ChevronDown,
  Code,
  FileText,
  Globe,
  type LucideIcon,
  MessagesSquare,
  Search,
} from 'lucide-react';

import { ExternalLink, isHttpUrl } from '@/components/data/external-link';
import { Section } from '@/components/data/section';
import { hostnameLabel } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type CoinDetail } from '@/types';

const MAX_LINKS_PER_GROUP = 4;

type LinkEntry = { href: string; text: string };

const uniqueByHref = (entries: LinkEntry[]) => {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (!isHttpUrl(entry.href) || seen.has(entry.href)) return false;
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
        links.homepage.map((href) => ({ href, text: hostnameLabel(href) })),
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
        links.explorers.map((href) => ({ href, text: hostnameLabel(href) })),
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
          text: hostnameLabel(href),
        })),
      ]),
    },
    {
      label: 'Announcements',
      icon: BookOpen,
      links: uniqueByHref(
        links.announcements.map((href) => ({
          href,
          text: hostnameLabel(href),
        })),
      ),
    },
    {
      label: 'Source code',
      icon: Code,
      links: uniqueByHref(
        links.repositories.map((href) => ({ href, text: hostnameLabel(href) })),
      ),
    },
  ].filter((group) => group.links.length > 0);

function LinkPill({ link }: { link: LinkEntry }) {
  return (
    <ExternalLink
      href={link.href}
      showIcon={false}
      title={link.href}
      className="max-w-full min-w-0 rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground outline-none hover:bg-accent hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/50 sm:max-w-44"
    >
      <span className="truncate">{link.text}</span>
    </ExternalLink>
  );
}

export function CoinLinks({ coin }: { coin: CoinDetail }) {
  const groups = linkGroups(coin);
  if (!groups.length) return null;

  return (
    <Section
      title="Links"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
      contentClassName="pt-3"
    >
      <dl className="flex flex-col gap-3.5 text-sm">
        {groups.map(({ label, icon: Icon, links }) => {
          const primary = links.slice(0, MAX_LINKS_PER_GROUP);
          const overflow = links.slice(MAX_LINKS_PER_GROUP);

          return (
            <div
              key={label}
              className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
            >
              <dt className="flex shrink-0 items-center gap-2 text-muted-foreground sm:py-1">
                <Icon className="size-3.5" aria-hidden="true" />

                {label}
              </dt>

              <dd className="flex min-w-0 flex-col items-start gap-1.5 sm:items-end">
                <div className="flex max-w-full min-w-0 flex-wrap gap-1.5 sm:justify-end">
                  {primary.map((link) => (
                    <LinkPill key={link.href} link={link} />
                  ))}
                </div>

                {overflow.length > 0 && (
                  <details className="group max-w-full">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-sm text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">
                        {`+${overflow.length} more`}
                      </span>

                      <span className="hidden group-open:inline">
                        Show fewer
                      </span>

                      <ChevronDown
                        className="size-3 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="mt-1.5 flex max-w-full min-w-0 flex-wrap gap-1.5 sm:justify-end">
                      {overflow.map((link) => (
                        <LinkPill key={link.href} link={link} />
                      ))}
                    </div>
                  </details>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </Section>
  );
}
