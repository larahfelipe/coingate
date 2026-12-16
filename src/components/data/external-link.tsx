import { type ComponentProps } from 'react';

import { ArrowUpRight } from 'lucide-react';

import { cn } from '@/lib/utils';

type ExternalLinkProps = Omit<ComponentProps<'a'>, 'target' | 'rel'> & {
  href: string;
  showIcon?: boolean;
};

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ExternalLink({
  href,
  children,
  className,
  showIcon = true,
  ...props
}: ExternalLinkProps) {
  if (!isHttpUrl(href)) {
    return <span className={className}>{children}</span>;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-sm underline-offset-4 outline-none transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/50',
        className,
      )}
      {...props}
    >
      {children}

      {showIcon && (
        <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
      )}

      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
