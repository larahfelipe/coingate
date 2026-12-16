'use client';

import { useRef } from 'react';

import { Search, X } from 'lucide-react';

import { Hint, Input } from '@/components/ui';
import { cn } from '@/lib/utils';

type FilterInputProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  maxLength?: number;
  className?: string;
};

export function FilterInput({
  value,
  onChange,
  label,
  placeholder = 'Filter',
  maxLength = 128,
  className,
}: FilterInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const clear = () => {
    onChange('');
    inputRef.current?.focus();
  };

  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />

      <Input
        ref={inputRef}
        type="search"
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        className={cn(
          'h-9 bg-card pl-9 max-sm:h-10 [&::-webkit-search-cancel-button]:hidden',
          value && 'pr-8',
        )}
      />

      {value && (
        <Hint label="Clear filter">
          <button
            type="button"
            onClick={clear}
            aria-label="Clear filter"
            className="absolute top-1/2 right-1.5 inline-grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-sm text-muted-foreground outline-none transition-colors after:absolute after:-inset-1.5 hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </Hint>
      )}
    </div>
  );
}
