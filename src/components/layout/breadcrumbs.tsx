import { Fragment } from 'react';

import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {items.map(({ label, href }, index) => (
          <Fragment key={`${index}:${label}`}>
            {index > 0 && (
              <li aria-hidden="true">
                <ChevronRight className="size-3" />
              </li>
            )}

            {href ? (
              <li>
                <Link
                  href={href}
                  className="rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {label}
                </Link>
              </li>
            ) : (
              <li
                aria-current="page"
                className="truncate font-medium text-foreground"
              >
                {label}
              </li>
            )}
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
