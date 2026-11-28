import { type ComponentProps } from 'react';

import { ArrowUpRight } from 'lucide-react';

import { cn } from '@/lib/utils';

type ExternalLinkProps = Omit<ComponentProps<'a'>, 'target' | 'rel'> & {
  href: string;
  showIcon?: boolean;
};

export function ExternalLink({
  href,
  children,
  className,
  showIcon = true,
  ...props
}: ExternalLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn(
        'inline-flex items-center gap-0.5 underline-offset-4 transition-colors hover:text-foreground hover:underline',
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
