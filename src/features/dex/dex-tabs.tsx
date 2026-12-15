import Link from 'next/link';

import { Flame, Sparkles, Trophy } from 'lucide-react';

import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import { Hint } from '@/components/ui';
import { cn } from '@/lib/utils';

import { dexHref, type DexTab } from './dex-params';

const TABS = [
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'new', label: 'New pools', icon: Sparkles },
  { id: 'top', label: 'Top pools', icon: Trophy },
] as const satisfies { id: DexTab; label: string; icon: unknown }[];

export function DexTabs({ network, tab }: { network?: string; tab: DexTab }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <nav
        aria-label="Pool lists"
        data-nav-group
        className="inline-flex h-9 max-w-full items-center overflow-x-auto rounded-lg border bg-card p-0.5 scrollbar-none max-sm:h-10"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const disabled = id === 'top' && !network;

          if (disabled) {
            return (
              <Hint
                key={id}
                label="Select a network to view top pools by 24h transactions"
                side="bottom"
              >
                <span
                  role="link"
                  tabIndex={0}
                  aria-disabled="true"
                  className="inline-flex h-full cursor-not-allowed items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground/50 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:px-3 sm:text-sm"
                >
                  <Icon className="size-3.5" aria-hidden="true" />

                  {label}
                </span>
              </Hint>
            );
          }

          return (
            <Link
              key={id}
              href={dexHref({ network, tab: id })}
              scroll={false}
              aria-current={tab === id ? 'true' : undefined}
              className={cn(
                'inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 sm:px-3 sm:text-sm',
                tab === id && 'bg-accent text-foreground',
                'nav-pending:bg-accent nav-pending:text-foreground nav-superseded:bg-transparent nav-superseded:text-muted-foreground',
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />

              {label}

              <NavPendingMarker />
            </Link>
          );
        })}
      </nav>

      {!network && (
        <p className="text-xs text-muted-foreground">
          Select a network to unlock Top pools.
        </p>
      )}
    </div>
  );
}
