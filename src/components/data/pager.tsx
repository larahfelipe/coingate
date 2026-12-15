import Link from 'next/link';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import { NavPendingMarker } from '@/components/layout/nav-pending-marker';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

import { EmptyState } from './states';

type PagerProps = {
  page: number;
  hasNext: boolean;
  href: (page: number) => string;
  label: string;
};

const itemClass = (disabled: boolean) =>
  cn(
    'inline-flex h-9 items-center gap-1 rounded-lg border bg-card px-3 text-sm font-medium outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:h-10',
    disabled
      ? 'pointer-events-none opacity-40'
      : 'hover:bg-accent nav-pending:opacity-60',
  );

export function Pager({ page, hasNext, href, label }: PagerProps) {
  return (
    <nav
      aria-label={label}
      data-nav-group
      className="flex items-center justify-between gap-3"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} className={itemClass(false)} rel="prev">
          <ChevronLeft className="size-4" aria-hidden="true" />

          <span>Previous</span>

          <NavPendingMarker />
        </Link>
      ) : (
        <span role="link" aria-disabled="true" className={itemClass(true)}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </span>
      )}

      <span className="text-sm text-muted-foreground tabular">{`Page ${page}`}</span>

      {hasNext ? (
        <Link href={href(page + 1)} className={itemClass(false)} rel="next">
          <span>Next</span>

          <ChevronRight className="size-4" aria-hidden="true" />

          <NavPendingMarker />
        </Link>
      ) : (
        <span role="link" aria-disabled="true" className={itemClass(true)}>
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}

export function PastLastPage({
  title,
  firstPageHref,
}: {
  title: string;
  firstPageHref: string;
}) {
  return (
    <EmptyState
      className="rounded-xl border bg-card"
      title={title}
      description="This page is past the end of the list."
      action={
        <Button asChild variant="outline" size="sm">
          <Link href={firstPageHref}>Go to the first page</Link>
        </Button>
      }
    />
  );
}
