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
      className="inline-flex h-8 items-center rounded-lg bg-secondary p-0.5"
    >
      {Object.entries(TVL_FLOORS).map(([id, { label }]) => (
        <Link
          key={id}
          href={poolsHref({ network, tvl: id as TvlFloor })}
          aria-current={id === active ? 'page' : undefined}
          scroll={false}
          className={cn(
            'inline-flex h-full items-center rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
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
