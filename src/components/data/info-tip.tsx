'use client';

import { Info } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';

export function InfoTip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        aria-label={`About ${label}`}
        className="inline-grid size-4 cursor-help place-items-center rounded-full text-muted-foreground/70 transition-colors hover:text-foreground"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>

      <TooltipContent side="top" className="max-w-64 leading-relaxed">
        {children}
      </TooltipContent>
    </Tooltip>
  );
}
