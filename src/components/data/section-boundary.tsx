'use client';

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
          'flex items-center gap-2 text-muted-foreground',
          className,
        )}
      >
        {title}

        <button
          type="button"
          onClick={() => retry()}
          className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline"
        >
          Retry
        </button>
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
        action={
          <Button variant="outline" size="sm" onClick={() => retry()}>
            <RotateCw aria-hidden="true" />
            Try again
          </Button>
        }
      />
    </div>
  );
}

export const SectionBoundary = catchError(SectionErrorFallback);
