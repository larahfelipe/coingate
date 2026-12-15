'use client';

import { useTransition } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Clock, RotateCw } from 'lucide-react';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

type RateLimitedStateProps = {
  source: string;
  noun: string;
  backHref: string;
  backLabel: string;
};

export function RateLimitedState({
  source,
  noun,
  backHref,
  backLabel,
}: RateLimitedStateProps) {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();

  return (
    <EmptyState
      as="h1"
      role="alert"
      icon={Clock}
      className="py-24"
      title={`This ${noun} could not be loaded right now`}
      description={`${source}’s free API rate limit was reached. Wait a minute and try again.`}
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={retrying}
            onClick={() => startRetry(() => router.refresh())}
          >
            <RotateCw
              className={cn(retrying && 'animate-spin')}
              aria-hidden="true"
            />

            <span>{retrying ? 'Retrying…' : 'Try again'}</span>
          </Button>

          <Button asChild variant="ghost" size="sm">
            <Link href={backHref}>{backLabel}</Link>
          </Button>
        </div>
      }
    />
  );
}
