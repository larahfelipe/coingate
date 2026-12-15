import { cn } from '@/lib/utils';
import { type TrustScore as TrustScoreValue } from '@/types';

const TRUST = {
  green: { label: 'High', className: 'bg-up' },
  yellow: { label: 'Moderate', className: 'bg-warning' },
  red: { label: 'Low', className: 'bg-down' },
} as const satisfies Record<
  TrustScoreValue,
  { label: string; className: string }
>;

export function TrustScore({
  value,
  score,
}: {
  value: TrustScoreValue | null;
  score?: number | null;
}) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  const { label, className } = TRUST[value];

  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap"
      title={`CoinGecko trust score: ${label.toLowerCase()}`}
    >
      <span
        aria-hidden="true"
        className={cn('size-2 rounded-full', className)}
      />

      {score !== undefined && score !== null ? (
        <>
          {`${score}/10`}

          <span className="sr-only">{` (${label.toLowerCase()} trust)`}</span>
        </>
      ) : (
        label
      )}
    </span>
  );
}
