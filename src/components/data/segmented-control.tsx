'use client';

import { cn } from '@/lib/utils';

type SegmentedControlProps<T extends string> = {
  label?: string;
  labelledBy?: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { id: T; label: string }[];
  className?: string;
};

export function SegmentedControl<T extends string>({
  label,
  labelledBy,
  value,
  onChange,
  options,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={cn(
        'inline-flex min-h-8 items-center rounded-lg bg-secondary p-0.5',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            'inline-flex h-7 cursor-pointer items-center justify-center rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
            value === option.id && 'bg-card text-foreground shadow-xs',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
