'use client';

import { RotateCw, TriangleAlert } from 'lucide-react';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';

type ErrorPageProps = {
  error: Error & { digest?: string };
  retry: () => void;
};

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  return (
    <EmptyState
      icon={TriangleAlert}
      className="py-28"
      title="Something went wrong"
      description={
        <>
          We could not load this page. The data provider may be rate limiting
          requests — please try again in a moment.
          {error.digest && (
            <span className="mt-2 block font-mono text-xs">
              Reference: {error.digest}
            </span>
          )}
        </>
      }
      action={
        <Button variant="outline" size="sm" onClick={() => retry()}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
      }
    />
  );
}
