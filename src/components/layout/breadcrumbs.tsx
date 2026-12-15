import { Fragment } from 'react';

import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        {items.map(({ label, href }, index) => (
          <Fragment key={`${index}:${label}`}>
            {index > 0 && (
              <li aria-hidden="true" className="shrink-0">
                <ChevronRight className="size-3" />
              </li>
            )}

            {href ? (
              <li className="shrink-0 whitespace-nowrap">
                <Link
                  href={href}
                  className="-my-1 inline-block rounded-sm py-1 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {label}
                </Link>
              </li>
            ) : (
              <li
                aria-current="page"
                className="min-w-0 truncate font-medium text-foreground"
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
