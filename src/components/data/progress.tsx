import { cn } from '@/lib/utils';

type ProgressProps = {
  value: number;
  label: string;
  className?: string;
  tone?: 'primary' | 'up' | 'down' | 'muted';
};

const TONES = {
  primary: 'bg-primary',
  up: 'bg-up',
  down: 'bg-down',
  muted: 'bg-muted-foreground/60',
} as const;

export function Progress({
  value,
  label,
  className,
  tone = 'primary',
}: ProgressProps) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(Math.max(safeValue, 0), 100);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn('h-1.5 overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-700',
          TONES[tone],
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
