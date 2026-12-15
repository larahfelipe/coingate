'use client';

import { useRef, useState } from 'react';

import { Info } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';

export function InfoTip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Radix tooltips only open on hover and focus, so taps and clicks toggle it
  // instead. Calling preventDefault skips Radix's own close-on-click handler.
  const isTouch = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        ref={trigger}
        type="button"
        aria-label={`About ${label}`}
        onPointerDown={(event) => {
          isTouch.current = event.pointerType === 'touch';
          if (isTouch.current) event.preventDefault();
        }}
        onPointerCancel={() => {
          isTouch.current = false;
        }}
        onBlur={() => {
          isTouch.current = false;
        }}
        onFocus={(event) => {
          if (isTouch.current) event.preventDefault();
        }}
        onClick={(event) => {
          event.preventDefault();
          if (isTouch.current) {
            isTouch.current = false;
            setOpen((current) => !current);
            return;
          }
          setOpen(true);
        }}
        className="relative inline-grid size-4 cursor-help place-items-center rounded-full text-muted-foreground/70 outline-none transition-colors after:absolute after:-inset-x-1.5 after:-inset-y-2 hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>

      <TooltipContent
        side="top"
        className="max-w-64 leading-relaxed"
        onPointerDownOutside={(event) => {
          // A tap on the trigger toggles it in onClick, so it must not also
          // count as a tap outside that closes it first.
          if (
            event.target instanceof Node &&
            trigger.current?.contains(event.target)
          ) {
            event.preventDefault();
          }
        }}
      >
        {children}
      </TooltipContent>
    </Tooltip>
  );
}
