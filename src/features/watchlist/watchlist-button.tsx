'use client';

import { memo, useEffect, useRef, useState } from 'react';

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
  const [blockedFlash, setBlockedFlash] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = status === 'watched';
  const blocked = status === 'full';

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const handleClick = () => {
    if (blocked) {
      setBlockedFlash(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setBlockedFlash(false), 2_000);
      return;
    }
    toggle();
  };

  return (
    <Hint
      label={
        active
          ? 'Remove from watchlist'
          : blocked
            ? `Watchlist is full (${limit} coins)`
            : 'Add to watchlist'
      }
      forceOpen={blocked && blockedFlash}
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
        onClick={handleClick}
        className={cn(
          'relative inline-grid shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground/60 outline-none transition-colors after:absolute after:-inset-1.5 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
          size === 'sm'
            ? 'size-7'
            : 'size-9 border hover:bg-accent max-sm:size-10',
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
