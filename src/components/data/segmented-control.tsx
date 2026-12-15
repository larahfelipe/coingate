'use client';

import { cn } from '@/lib/utils';

type SegmentedControlLabel =
  | { label: string; labelledBy?: undefined }
  | { label?: undefined; labelledBy: string };

type SegmentedControlProps<T extends string> = SegmentedControlLabel & {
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
        'inline-flex min-h-8 max-w-full items-center overflow-x-auto rounded-lg bg-secondary p-0.5 scrollbar-none',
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
            'inline-flex h-7 shrink-0 cursor-pointer items-center justify-center rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 max-sm:h-8 max-sm:px-2',
            value === option.id && 'bg-card text-foreground shadow-xs',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
