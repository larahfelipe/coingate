'use client';

import { Search } from 'lucide-react';

import { Input } from '@/components/ui';
import { cn } from '@/lib/utils';

type FilterInputProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
};

export function FilterInput({
  value,
  onChange,
  label,
  placeholder = 'Filter',
  className,
}: FilterInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />

      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-9 bg-card pl-9 max-sm:h-10"
      />
    </div>
  );
}
