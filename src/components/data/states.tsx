import { type ReactNode } from 'react';

import { type LucideIcon, SearchX } from 'lucide-react';

import { cn } from '@/lib/utils';

type EmptyStateProps = {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  as?: 'h1' | 'h2' | 'p';
  role?: 'alert' | 'status';
  className?: string;
};

export function EmptyState({
  title,
  description,
  icon: Icon = SearchX,
  action,
  as: Title = 'p',
  role,
  className,
}: EmptyStateProps) {
  return (
    <div
      role={role}
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-6 py-12 text-center',
        className,
      )}
    >
      <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>

      <div className="flex max-w-sm flex-col gap-1">
        <Title
          className={cn(
            'font-medium',
            Title === 'h1' ? 'text-base font-semibold' : 'text-sm',
          )}
        >
          {title}
        </Title>

        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>

      {action}
    </div>
  );
}
