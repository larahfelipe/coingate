import {
  CalculatorSkeleton,
  CardSkeleton,
  StatsSkeleton,
} from '@/components/data/skeletons';
import { Skeleton } from '@/components/ui';

export default function LiquidityPoolLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex flex-col gap-6 pt-6 pb-16"
    >
      <span className="sr-only">Loading liquidity pool</span>

      <Skeleton className="h-4 w-48" />

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-full" />

          <Skeleton className="h-7 w-48" />
        </div>

        <Skeleton className="h-9 w-40" />

        <Skeleton className="h-4 w-56" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <StatsSkeleton items={8} />

        <CardSkeleton />
      </div>

      <CalculatorSkeleton />
    </div>
  );
}
