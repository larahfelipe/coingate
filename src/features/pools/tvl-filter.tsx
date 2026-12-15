import Link from 'next/link';

import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import { cn } from '@/lib/utils';

import { poolsHref, TVL_FLOORS, type TvlFloor } from './pool-links';

export function TvlFilter({
  network,
  active,
}: {
  network?: string;
  active: TvlFloor;
}) {
  return (
    <nav
      aria-label="Minimum TVL"
      data-nav-group
      className="inline-flex h-8 max-w-full items-center overflow-x-auto rounded-lg bg-secondary p-0.5 scrollbar-none max-sm:h-9"
    >
      {Object.entries(TVL_FLOORS).map(([id, { label }]) => (
        <Link
          key={id}
          href={poolsHref({ network, tvl: id as TvlFloor })}
          aria-current={id === active ? 'true' : undefined}
          scroll={false}
          className={cn(
            'inline-flex h-full items-center rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
            id === active && 'bg-card text-foreground shadow-xs',
            'nav-pending:bg-card nav-pending:text-foreground nav-pending:shadow-xs nav-superseded:bg-transparent nav-superseded:text-muted-foreground nav-superseded:shadow-none',
          )}
        >
          {label}

          <NavPendingMarker />
        </Link>
      ))}
    </nav>
  );
}
