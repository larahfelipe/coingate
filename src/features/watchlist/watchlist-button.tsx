'use client';

import { Star } from 'lucide-react';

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
  const { has, toggle } = useWatchlist();
  const active = has(id);

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={
        active ? `Remove ${name} from watchlist` : `Add ${name} to watchlist`
      }
      onClick={() => toggle(id)}
      className={cn(
        'inline-grid shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground/60 transition-colors hover:text-foreground',
        size === 'sm' ? 'size-7' : 'size-9 border hover:bg-accent',
        active && 'text-warning hover:text-warning',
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
  );
}
