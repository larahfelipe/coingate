'use client';

import { useEffect, useTransition } from 'react';

import Link from 'next/link';

import { RotateCw, TriangleAlert } from 'lucide-react';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

type ErrorPageProps = {
  error: (Error & { digest?: string }) | unknown;
  retry: () => void;
};

function readDigest(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'digest' in error) {
    const digest = (error as { digest?: unknown }).digest;
    return typeof digest === 'string' && digest ? digest : undefined;
  }
  return undefined;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  const [retrying, startRetry] = useTransition();
  const digest = readDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      as="h1"
      role="alert"
      icon={TriangleAlert}
      className="py-28"
      title="Something went wrong"
      description={
        <>
          We could not load this page. The data provider may be rate limiting
          requests — please try again in a moment.
          {digest && (
            <span className="mt-2 block font-mono text-xs">
              Reference: {digest}
            </span>
          )}
        </>
      }
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={retrying}
            onClick={() => startRetry(() => retry())}
          >
            <RotateCw
              className={cn(retrying && 'animate-spin')}
              aria-hidden="true"
            />

            <span>{retrying ? 'Retrying…' : 'Try again'}</span>
          </Button>

          <Button asChild variant="ghost" size="sm">
            <Link href="/coins">Back to markets</Link>
          </Button>
        </div>
      }
    />
  );
}
