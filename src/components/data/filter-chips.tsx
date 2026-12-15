import { type ReactNode } from 'react';

import Link from 'next/link';

import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

const filterChipClass = (active: boolean) =>
  cn(
    'inline-flex h-8 shrink-0 snap-start items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:h-9',
    active
      ? 'border-foreground bg-foreground text-background'
      : 'bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground',
    'nav-pending:border-foreground nav-pending:bg-foreground nav-pending:text-background nav-superseded:border-border nav-superseded:bg-card nav-superseded:text-muted-foreground',
  );

type FilterChipLinkProps = {
  href: string;
  active: boolean;
  scroll?: boolean;
  children: ReactNode;
};

export function FilterChipLink({
  href,
  active,
  scroll = false,
  children,
}: FilterChipLinkProps) {
  return (
    <Link
      href={href}
      scroll={scroll}
      aria-current={active ? 'true' : undefined}
      className={filterChipClass(active)}
    >
      {children}

      <NavPendingMarker />
    </Link>
  );
}

type FilterChipBarProps = {
  label: string;
  children: ReactNode;
  trailing?: ReactNode;
};

export function FilterChipBar({
  label,
  children,
  trailing,
}: FilterChipBarProps) {
  return (
    <nav aria-label={label} data-nav-group className="flex items-center gap-2">
      <div
        className={cn(
          'min-w-0 flex-1 overflow-x-auto scrollbar-none',
          trailing
            ? '-ml-4 pl-4 pr-3 mask-r-from-92% sm:-ml-6 sm:pl-6'
            : '-mx-4 px-4 sm:-mx-6 sm:px-6',
        )}
      >
        <ul className="flex snap-x items-center gap-2 py-1">{children}</ul>
      </div>

      {trailing && <div className="shrink-0">{trailing}</div>}
    </nav>
  );
}

export function FilterChipBarSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="flex gap-2 overflow-hidden py-1" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton
          key={index}
          className="h-8 w-24 shrink-0 rounded-full max-sm:h-9"
        />
      ))}
    </div>
  );
}
