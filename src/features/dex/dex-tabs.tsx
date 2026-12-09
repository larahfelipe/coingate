import Link from 'next/link';

import { Flame, Sparkles, Trophy } from 'lucide-react';

import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import { cn } from '@/lib/utils';

import { dexHref, type DexTab } from './dex-params';

const TABS = [
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'new', label: 'New pools', icon: Sparkles },
  { id: 'top', label: 'Top pools', icon: Trophy },
] as const satisfies { id: DexTab; label: string; icon: unknown }[];

export function DexTabs({ network, tab }: { network?: string; tab: DexTab }) {
  return (
    <nav
      aria-label="Pool lists"
      data-nav-group
      className="inline-flex h-9 items-center rounded-lg border bg-card p-0.5"
    >
      {TABS.filter(({ id }) => id !== 'top' || network).map(
        ({ id, label, icon: Icon }) => (
          <Link
            key={id}
            href={dexHref({ network, tab: id })}
            aria-current={tab === id ? 'page' : undefined}
            className={cn(
              'inline-flex h-full items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
              tab === id && 'bg-accent text-foreground',
              'nav-pending:bg-accent nav-pending:text-foreground nav-superseded:bg-transparent nav-superseded:text-muted-foreground',
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />

            {label}

            <NavPendingMarker />
          </Link>
        ),
      )}
    </nav>
  );
}
