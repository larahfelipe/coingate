import { type ReactNode } from 'react';

import { cn } from '@/lib/utils';

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-4 pt-8 pb-6 animate-fade-up',
        className,
      )}
    >
      <div className="flex min-w-0 max-w-2xl flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {title}
        </h1>

        {description && (
          <div className="text-sm text-pretty text-muted-foreground sm:text-base">
            {description}
          </div>
        )}
      </div>

      {actions}
    </div>
  );
}
