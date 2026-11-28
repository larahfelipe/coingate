import { cn } from '@/lib/utils';

export function EstimateTag({ className }: { className?: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'rounded-sm border border-dashed px-1 text-[0.625rem] leading-4 font-medium text-muted-foreground',
          className,
        )}
      >
        est.
      </span>

      <span className="sr-only">(estimate)</span>
    </>
  );
}
