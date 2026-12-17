import type * as React from 'react';

import { cn } from '@/lib/utils';

const base =
  'inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 w-fit px-2 py-0.5 text-xs font-medium rounded-md border overflow-hidden focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] [&>svg]:size-3 [&>svg]:pointer-events-none';

const variants = {
  default:
    'border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary/90',
  secondary:
    'border-transparent bg-secondary text-secondary-foreground [a&]:hover:bg-accent',
  primary:
    'border-transparent bg-primary/10 text-primary [a&]:hover:bg-primary/15',
  outline:
    'text-muted-foreground [a&]:hover:bg-accent [a&]:hover:text-foreground',
  up: 'border-transparent bg-up/10 text-up',
  down: 'border-transparent bg-down/10 text-down',
  warning: 'border-transparent bg-warning/15 text-warning',
};

function Badge({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<'span'> & { variant?: keyof typeof variants }) {
  return (
    <span
      data-slot="badge"
      className={cn(base, variants[variant], className)}
      {...props}
    />
  );
}

export { Badge };
