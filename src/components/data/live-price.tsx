'use client';

import { useState } from 'react';

import { cn } from '@/lib/utils';

import { Price } from './price';

export function LivePrice({
  value,
  className,
}: {
  value: number | null;
  className?: string;
}) {
  const [previous, setPrevious] = useState(value);
  const [flash, setFlash] = useState<{
    direction: 'up' | 'down';
    key: number;
  } | null>(null);

  if (value !== previous) {
    setPrevious(value);
    if (value !== null && previous !== null) {
      setFlash({
        direction: value > previous ? 'up' : 'down',
        key: (flash?.key ?? 0) + 1,
      });
    }
  }

  return (
    <span
      key={flash?.key}
      className={cn(
        'rounded px-1 -mx-1',
        flash?.direction === 'up' && 'animate-flash-up',
        flash?.direction === 'down' && 'animate-flash-down',
        className,
      )}
    >
      <Price value={value} />
    </span>
  );
}
