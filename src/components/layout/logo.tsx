import Link from 'next/link';

import { SITE } from '@/lib/site';

export function Logo() {
  return (
    <Link
      href="/coins"
      className="group flex shrink-0 items-center gap-2 rounded-lg outline-offset-4"
    >
      <span className="grid size-7 place-items-center rounded-lg bg-foreground text-background transition-transform duration-300 group-hover:rotate-[-8deg]">
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
          <path
            d="M17.5 7.2a6.5 6.5 0 1 0 0 9.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          <circle cx="17.6" cy="12" r="1.7" fill="currentColor" />
        </svg>
      </span>

      <span className="text-[0.95rem] font-semibold tracking-tight">
        {SITE.name}
      </span>
    </Link>
  );
}
