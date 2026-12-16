'use client';

import { useEffect, useRef, useState } from 'react';

import { Check, Copy } from 'lucide-react';

import { Hint } from '@/components/ui';
import { cn } from '@/lib/utils';

type CopyButtonProps = {
  value: string;
  label?: string;
  className?: string;
};

const FEEDBACK_MS = 1_600;

export function CopyButton({
  value,
  label = 'Copy to clipboard',
  className,
}: CopyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const scheduleReset = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (mountedRef.current) setStatus('idle');
    }, FEEDBACK_MS);
  };

  const copy = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {
      copied = false;
    }
    if (!mountedRef.current) return;
    setStatus(copied ? 'copied' : 'error');
    scheduleReset();
  };

  const hintLabel =
    status === 'copied'
      ? 'Copied'
      : status === 'error'
        ? 'Could not copy'
        : label;

  return (
    <span className="inline-flex shrink-0 items-center">
      <Hint label={hintLabel} forceOpen={status !== 'idle'}>
        <button
          type="button"
          onClick={copy}
          aria-label={label}
          className={cn(
            'relative inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors after:absolute after:-inset-1.5 hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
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
        </button>
      </Hint>

      <span role="status" className="sr-only">
        {status === 'copied'
          ? 'Copied'
          : status === 'error'
            ? 'Could not copy to clipboard'
            : ''}
      </span>
    </span>
  );
}
