import { type ReactNode } from 'react';

import { Info, TriangleAlert } from 'lucide-react';

import { cn } from '@/lib/utils';

const VARIANTS = {
  warning: {
    icon: TriangleAlert,
    className: 'border-warning/40 bg-warning/10',
    iconClassName: 'text-warning',
  },
  info: {
    icon: Info,
    className: 'bg-secondary/60',
    iconClassName: 'text-muted-foreground',
  },
} as const;

export function Callout({
  variant = 'info',
  children,
  className,
}: {
  variant?: keyof typeof VARIANTS;
  children: ReactNode;
  className?: string;
}) {
  const {
    icon: Icon,
    className: variantClass,
    iconClassName,
  } = VARIANTS[variant];

  return (
    <div
      role="note"
      className={cn(
        'flex gap-3 rounded-xl border px-4 py-3 text-sm',
        variantClass,
        className,
      )}
    >
      <Icon
        className={cn('mt-0.5 size-4 shrink-0', iconClassName)}
        aria-hidden="true"
      />

      <div className="min-w-0">{children}</div>
    </div>
  );
}
