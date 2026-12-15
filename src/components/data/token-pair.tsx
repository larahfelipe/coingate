import { cn } from '@/lib/utils';

import { TokenIcon } from './token-icon';

type TokenLike = { name: string; symbol: string; image: string | null };

export function TokenPairIcon({
  base,
  quote,
  size = 24,
  className,
}: {
  base: TokenLike;
  quote: TokenLike;
  size?: number;
  className?: string;
}) {
  const quoteSize = Math.round(size * 0.75);

  return (
    <span
      className={cn('relative inline-flex shrink-0', className)}
      style={{ width: Math.round(size * 1.6), height: size }}
    >
      <TokenIcon
        src={base.image}
        name={base.name}
        size={size}
        className="relative z-[1] ring-2 ring-background"
      />

      <TokenIcon
        src={quote.image}
        name={quote.name}
        size={quoteSize}
        className="absolute right-0 bottom-0 ring-2 ring-background"
      />
    </span>
  );
}
