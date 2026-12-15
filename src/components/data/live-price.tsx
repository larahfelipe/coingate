'use client';

import { useEffect, useRef } from 'react';

import { isFiniteNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

import { Price } from './price';

export function LivePrice({
  value,
  className,
}: {
  value: number | null;
  className?: string;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const previousRef = useRef(value);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = value;

    if (
      !isFiniteNumber(value) ||
      !isFiniteNumber(previous) ||
      value === previous
    ) {
      return;
    }

    const element = spanRef.current;
    if (
      !element ||
      typeof element.animate !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const token = value > previous ? 'var(--up)' : 'var(--down)';
    for (const animation of element.getAnimations()) {
      animation.cancel();
    }
    element.animate(
      [
        { backgroundColor: `color-mix(in oklab, ${token} 18%, transparent)` },
        { backgroundColor: 'transparent' },
      ],
      { duration: 1_200, easing: 'ease-out' },
    );
  }, [value]);

  return (
    <span ref={spanRef} className={cn('-mx-1 rounded px-1', className)}>
      <Price value={value} />
    </span>
  );
}
