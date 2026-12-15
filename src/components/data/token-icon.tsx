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

export function TokenIcon({ src, name, size = 24, className }: TokenIconProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const usable = src && src !== failedSrc && !PLACEHOLDER_PATTERN.test(src);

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
      src={src}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      onError={() => setFailedSrc(src)}
      className={cn('shrink-0 rounded-full bg-muted object-cover', className)}
    />
  );
}
