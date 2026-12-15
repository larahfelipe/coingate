'use client';

import { memo } from 'react';

import { Star } from 'lucide-react';

import { Hint } from '@/components/ui';
import { useWatchlistStatus } from '@/hooks/use-watchlist';
import { cn } from '@/lib/utils';

type WatchlistButtonProps = {
  id: string;
  name: string;
  className?: string;
  size?: 'sm' | 'md';
};

export const WatchlistButton = memo(function WatchlistButton({
  id,
  name,
  className,
  size = 'sm',
}: WatchlistButtonProps) {
  const { status, toggle, limit } = useWatchlistStatus(id);
  const active = status === 'watched';
  const blocked = status === 'full';

  return (
    <Hint
      label={
        active
          ? 'Remove from watchlist'
          : blocked
            ? `Watchlist is full (${limit} coins)`
            : 'Add to watchlist'
      }
    >
      <button
        type="button"
        aria-pressed={active}
        aria-disabled={blocked || undefined}
        aria-label={
          active
            ? `Remove ${name} from watchlist`
            : blocked
              ? `Watchlist is full at ${limit} coins. Remove a coin to add ${name}.`
              : `Add ${name} to watchlist`
        }
        onClick={() => {
          if (!blocked) toggle();
        }}
        className={cn(
          'inline-grid shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground/60 outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
          size === 'sm' ? 'size-7' : 'size-9 border hover:bg-accent',
          active && 'text-warning hover:text-warning',
          blocked &&
            'cursor-not-allowed text-muted-foreground/30 hover:text-muted-foreground/30',
          className,
        )}
      >
        <Star
          aria-hidden="true"
          className={cn(
            'transition-transform duration-300',
            size === 'sm' ? 'size-3.5' : 'size-4',
            active && 'scale-110 fill-current',
          )}
        />
      </button>
    </Hint>
  );
});
