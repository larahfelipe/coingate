import Link from 'next/link';
import { connection } from 'next/server';

import { ArrowRight } from 'lucide-react';

import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import { cn } from '@/lib/utils';
import { getCategories } from '@/server/coingecko/api';

const FEATURED_COUNT = 10;

const chipClass = (active: boolean) =>
  cn(
    'inline-flex h-8 shrink-0 snap-start items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors',
    active
      ? 'border-foreground bg-foreground text-background'
      : 'bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground',
    'nav-pending:border-foreground nav-pending:bg-foreground nav-pending:text-background nav-superseded:border-border nav-superseded:bg-card nav-superseded:text-muted-foreground',
  );

export async function CategoryBar({ active }: { active?: string }) {
  await connection();
  const categories = await getCategories();
  const featured = categories.slice(0, FEATURED_COUNT);
  const current = active
    ? categories.find((category) => category.id === active)
    : undefined;
  const chips =
    current && !featured.includes(current) ? [current, ...featured] : featured;

  return (
    <nav
      aria-label="Filter by category"
      data-nav-group
      className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:-mx-6 sm:px-6"
    >
      <ul className="flex snap-x gap-2 pb-0.5">
        <li>
          <Link
            href="/coins"
            scroll={false}
            aria-current={!active ? 'page' : undefined}
            className={chipClass(!active)}
          >
            All
            <NavPendingMarker />
          </Link>
        </li>

        {chips.map((category) => (
          <li key={category.id}>
            <Link
              href={`/coins?category=${encodeURIComponent(category.id)}`}
              scroll={false}
              aria-current={category.id === active ? 'page' : undefined}
              className={chipClass(category.id === active)}
            >
              {category.name}

              <NavPendingMarker />
            </Link>
          </li>
        ))}

        <li>
          <Link
            href="/categories"
            className="inline-flex h-8 shrink-0 items-center gap-1 px-2 text-xs font-medium whitespace-nowrap text-primary hover:underline"
          >
            All categories
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </li>
      </ul>
    </nav>
  );
}

export async function categoryName(id: string) {
  const categories = await getCategories();
  return categories.find((category) => category.id === id)?.name ?? null;
}
