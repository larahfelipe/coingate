'use client';

import { useTransition } from 'react';

import { catchError, type ErrorInfo } from 'next/error';

import { CloudOff, RotateCw } from 'lucide-react';

import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

import { EmptyState } from './states';

type FallbackProps = {
  title?: string;
  compact?: boolean;
  className?: string;
};

function RetryControl({
  onRetry,
  compact,
}: {
  onRetry: () => void;
  compact: boolean;
}) {
  const [retrying, startRetry] = useTransition();

  if (compact) {
    return (
      <button
        type="button"
        disabled={retrying}
        onClick={() => startRetry(() => onRetry())}
        className="shrink-0 cursor-pointer rounded-sm font-medium whitespace-nowrap text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
      >
        {retrying ? 'Retrying…' : 'Retry'}
      </button>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={retrying}
      onClick={() => startRetry(() => onRetry())}
    >
      <RotateCw className={cn(retrying && 'animate-spin')} aria-hidden="true" />

      <span>{retrying ? 'Retrying…' : 'Try again'}</span>
    </Button>
  );
}

function SectionErrorFallback(
  {
    title = 'This data is temporarily unavailable',
    compact = false,
    className,
  }: FallbackProps,
  { retry }: ErrorInfo,
) {
  if (compact) {
    return (
      <p
        role="alert"
        className={cn(
          'flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground',
          className,
        )}
      >
        <span>{title}</span>

        <RetryControl onRetry={retry} compact />
      </p>
    );
  }

  return (
    <div
      role="alert"
      className={cn('rounded-xl border border-dashed bg-card', className)}
    >
      <EmptyState
        icon={CloudOff}
        title={title}
        description="The data provider did not respond as expected, possibly because its free rate limit was reached. Nothing is shown rather than stale or partial figures. Try again in a minute."
        action={<RetryControl onRetry={retry} compact={false} />}
      />
    </div>
  );
}

export const SectionBoundary = catchError(SectionErrorFallback);
