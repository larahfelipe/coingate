'use client';

import { Star } from 'lucide-react';

import { Hint } from '@/components/ui';
import { useWatchlist } from '@/hooks/use-watchlist';
import { cn } from '@/lib/utils';

type WatchlistButtonProps = {
  id: string;
  name: string;
  className?: string;
  size?: 'sm' | 'md';
};

export function WatchlistButton({
  id,
  name,
  className,
  size = 'sm',
}: WatchlistButtonProps) {
  const { has, toggle, isFull, limit } = useWatchlist();
  const active = has(id);
  const blocked = !active && isFull;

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
          if (!blocked) toggle(id);
        }}
        className={cn(
          'inline-grid shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground/60 transition-colors hover:text-foreground',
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
}
