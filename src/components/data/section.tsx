import { type ReactNode, useId } from 'react';

import { SOURCES, type SourceName } from '@/lib/site';
import { cn } from '@/lib/utils';

import { ExternalLink } from './external-link';

type SectionProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  source?: { name: SourceName; href?: string };
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function Section({
  title,
  description,
  action,
  source,
  children,
  className,
  contentClassName,
}: SectionProps) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground',
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={headingId} className="text-sm font-semibold tracking-tight">
            {title}
          </h2>

          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>

        {action}
      </header>

      <div className={cn('min-w-0 flex-1 p-5', contentClassName)}>
        {children}
      </div>

      {source && (
        <footer className="flex gap-1 border-t px-5 py-2.5 text-[0.7rem] text-muted-foreground">
          <span>Source:</span>

          <ExternalLink href={source.href ?? SOURCES[source.name].href}>
            {SOURCES[source.name].name}
          </ExternalLink>
        </footer>
      )}
    </section>
  );
}
