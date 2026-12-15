'use client';

import { useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { Hourglass, RotateCw } from 'lucide-react';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';

export function PoolRateLimited() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();

  return (
    <EmptyState
      icon={Hourglass}
      className="py-28"
      title="GeckoTerminal rate limit reached"
      description="GeckoTerminal’s free API allows 10 requests a minute, and this server has reached that limit. Wait a minute, then try again."
      action={
        <Button
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => startRefresh(() => router.refresh())}
        >
          <RotateCw
            aria-hidden="true"
            className={refreshing ? 'animate-spin' : undefined}
          />

          {refreshing ? 'Retrying…' : 'Try again'}
        </Button>
      }
    />
  );
}
