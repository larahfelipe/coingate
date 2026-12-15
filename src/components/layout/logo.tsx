import Link from 'next/link';

export function Logo() {
  return (
    <Link
      href="/coins"
      className="group flex shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <svg
        viewBox="0 0 32 32"
        className="size-7 shrink-0 transition-transform duration-300 group-hover:rotate-[-8deg]"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="9" className="fill-brand" />

        <circle
          cx="13.5"
          cy="13.5"
          r="6"
          fill="none"
          strokeWidth="2.2"
          className="stroke-white"
        />

        <circle cx="18.5" cy="18.5" r="7.3" className="fill-brand" />

        <circle cx="18.5" cy="18.5" r="6" className="fill-brand-coin" />

        <circle
          cx="18.5"
          cy="18.5"
          r="3"
          fill="none"
          strokeWidth="1.6"
          className="stroke-brand-coin-ring"
        />
      </svg>

      <span className="text-[0.95rem] font-semibold tracking-tight">
        coin<span className="text-primary">gate</span>
      </span>
    </Link>
  );
}
