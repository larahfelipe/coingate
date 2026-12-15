'use client';

import { useId, useState } from 'react';

import { cn } from '@/lib/utils';

const COLLAPSED_LENGTH = 600;

export function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const collapsible = text.length > COLLAPSED_LENGTH;
  const paragraphs = text.split(/\n{2,}/).filter(Boolean);

  return (
    <div className="flex flex-col items-start gap-2">
      <div
        id={id}
        className={cn(
          'flex max-w-prose flex-col gap-3 text-sm leading-relaxed text-pretty break-words text-muted-foreground',
          collapsible &&
            !expanded &&
            'max-h-36 overflow-hidden mask-b-from-40%',
        )}
      >
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>

      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className="-my-1 cursor-pointer rounded-sm py-1 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
