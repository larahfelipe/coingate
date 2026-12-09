'use client';

import { Suspense } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { NAV_ITEMS } from '@/lib/site';
import { cn } from '@/lib/utils';

import { NavPendingMarker } from './nav-pending-marker';

type Variant = 'bar' | 'pills';

type MainNavProps = {
  variant?: Variant;
  className?: string;
};

const isActive = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));

function NavLinks({
  variant,
  pathname,
}: {
  variant: Variant;
  pathname: string | null;
}) {
  return (
    <ul className="flex items-center gap-1">
      {NAV_ITEMS.map(({ href, label }) => {
        const active = isActive(pathname, href);

        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group/nav-link relative inline-flex h-8 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
                active && 'text-foreground',
                variant === 'pills' && active && 'bg-accent',
                'nav-pending:text-foreground nav-superseded:text-muted-foreground',
                variant === 'pills' &&
                  'nav-pending:bg-accent nav-superseded:bg-transparent',
              )}
            >
              {label}

              {variant === 'bar' && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-3 -bottom-[12px] h-0.5 rounded-full bg-foreground transition-opacity duration-300',
                    active ? 'opacity-100' : 'opacity-0',
                    'group-nav-pending/nav-link:opacity-100 group-nav-superseded/nav-link:opacity-0',
                  )}
                />
              )}

              <NavPendingMarker />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveNavLinks({ variant }: { variant: Variant }) {
  return <NavLinks variant={variant} pathname={usePathname()} />;
}

export function MainNav({ variant = 'bar', className }: MainNavProps) {
  return (
    <nav aria-label="Main" data-nav-group className={className}>
      <Suspense fallback={<NavLinks variant={variant} pathname={null} />}>
        <ActiveNavLinks variant={variant} />
      </Suspense>
    </nav>
  );
}
