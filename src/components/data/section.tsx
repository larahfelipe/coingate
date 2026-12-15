import { type ReactNode, useId } from 'react';

import { SOURCES, type SourceName } from '@/lib/site';
import { cn } from '@/lib/utils';

import { ExternalLink } from './external-link';
import { RelativeTime } from './relative-time';

type SectionSource =
  { name: SourceName; href?: string } | { label: string; href: string };

type SectionProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  source?: SectionSource | SectionSource[];
  updatedAt?: number | string | null;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

const sourceLink = (source: SectionSource) =>
  'name' in source
    ? {
        label: SOURCES[source.name].name,
        href: source.href ?? SOURCES[source.name].href,
      }
    : source;

export function Section({
  title,
  description,
  action,
  source,
  updatedAt,
  children,
  className,
  contentClassName,
}: SectionProps) {
  const headingId = useId();
  const sources = (source ? [source].flat() : []).map(sourceLink);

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
            <div className="text-xs text-muted-foreground">{description}</div>
          )}
        </div>

        {action}
      </header>

      <div className={cn('min-w-0 flex-1 p-5', contentClassName)}>
        {children}
      </div>

      {(sources.length > 0 || updatedAt) && (
        <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-5 py-2.5 text-[0.7rem] text-muted-foreground">
          {sources.length > 0 && (
            <span className="flex flex-wrap gap-1">
              <span>{sources.length > 1 ? 'Sources:' : 'Source:'}</span>

              {sources.map(({ label, href }, index) => (
                <span key={`${label}-${href}`}>
                  <ExternalLink href={href}>{label}</ExternalLink>

                  {index < sources.length - 1 && ','}
                </span>
              ))}
            </span>
          )}

          {updatedAt && (
            <span className="sm:ml-auto">
              {'Updated '}

              <RelativeTime value={updatedAt} />
            </span>
          )}
        </footer>
      )}
    </section>
  );
}
