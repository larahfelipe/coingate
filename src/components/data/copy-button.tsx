'use client';

import { useEffect, useState } from 'react';

import { Check, Copy } from 'lucide-react';

import { Hint } from '@/components/ui';
import { cn } from '@/lib/utils';

type CopyButtonProps = {
  value: string;
  label?: string;
  className?: string;
};

export function CopyButton({
  value,
  label = 'Copy to clipboard',
  className,
}: CopyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (status === 'idle') return;
    const timeout = setTimeout(() => setStatus('idle'), 1_600);
    return () => clearTimeout(timeout);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
  };

  const hintLabel =
    status === 'copied'
      ? 'Copied'
      : status === 'error'
        ? 'Could not copy'
        : label;

  return (
    <Hint label={hintLabel}>
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        className={cn(
          'inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
          className,
        )}
      >
        {status === 'copied' ? (
          <Check className="size-3.5 text-up" aria-hidden="true" />
        ) : (
          <Copy
            className={cn('size-3.5', status === 'error' && 'text-down')}
            aria-hidden="true"
          />
        )}

        <span role="status" className="sr-only">
          {status === 'copied'
            ? 'Copied'
            : status === 'error'
              ? 'Could not copy to clipboard'
              : ''}
        </span>
      </button>
    </Hint>
  );
}
