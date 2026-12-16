'use client';

import { useState } from 'react';

import Image from 'next/image';

import { cn } from '@/lib/utils';

type TokenIconProps = {
  src: string | null | undefined;
  name: string;
  size?: number;
  className?: string;
};

const PLACEHOLDER_PATTERN = /missing[_-](thumb|small|large)|\/missing\.png/;

const safeImageSrc = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || PLACEHOLDER_PATTERN.test(trimmed)) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.username || url.password) return null;
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

export function TokenIcon({ src, name, size = 24, className }: TokenIconProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const safeSrc = safeImageSrc(src);
  const usable = safeSrc !== null && safeSrc !== failedSrc;

  if (!usable) {
    const initial = name.trim().charAt(0);
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size, fontSize: size * 0.42 }}
        className={cn(
          'grid shrink-0 place-items-center rounded-full bg-muted font-semibold text-muted-foreground uppercase',
          className,
        )}
      >
        {initial}
      </span>
    );
  }

  return (
    <Image
      src={safeSrc}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      style={{ width: size, height: size }}
      onError={() => setFailedSrc(safeSrc)}
      className={cn('shrink-0 rounded-full bg-muted object-cover', className)}
    />
  );
}
