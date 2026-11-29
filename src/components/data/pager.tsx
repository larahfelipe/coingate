import Link from 'next/link';

import { ChevronLeft, ChevronRight } from 'lucide-react';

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
    'inline-flex h-9 items-center gap-1 rounded-lg border bg-card px-3 text-sm font-medium transition-colors',
    disabled ? 'pointer-events-none opacity-40' : 'hover:bg-accent',
  );

export function Pager({ page, hasNext, href, label }: PagerProps) {
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} className={itemClass(false)} rel="prev">
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={itemClass(true)}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </span>
      )}

      <span className="text-sm text-muted-foreground tabular">{`Page ${page}`}</span>

      {hasNext ? (
        <Link href={href(page + 1)} className={itemClass(false)} rel="next">
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true" className={itemClass(true)}>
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
