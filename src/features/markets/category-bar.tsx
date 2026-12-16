import Link from 'next/link';
import { connection } from 'next/server';

import { ArrowRight } from 'lucide-react';

import {
  FilterChipBar,
  FilterChipBarSkeleton,
  FilterChipLink,
} from '@/components/data/filter-chips';
import { getCategories } from '@/server/coingecko/api';

const FEATURED_COUNT = 10;

export async function CategoryBar({ active }: { active?: string }) {
  await connection();
  const categories = await getCategories();
  const featured = categories.slice(0, FEATURED_COUNT);
  const activeLower = active?.toLowerCase();
  const current = activeLower
    ? categories.find((category) => category.id.toLowerCase() === activeLower)
    : undefined;
  const chips =
    current && !featured.includes(current) ? [current, ...featured] : featured;

  return (
    <FilterChipBar
      label="Filter by category"
      trailing={
        <Link
          href="/categories"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium whitespace-nowrap text-primary outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          All categories
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      }
    >
      <li>
        <FilterChipLink href="/coins" active={!active}>
          All
        </FilterChipLink>
      </li>

      {chips.map((category) => (
        <li key={category.id}>
          <FilterChipLink
            href={`/coins?category=${encodeURIComponent(category.id)}`}
            active={category.id === active}
          >
            {category.name}
          </FilterChipLink>
        </li>
      ))}
    </FilterChipBar>
  );
}

export function CategoryBarSkeleton() {
  return <FilterChipBarSkeleton count={FEATURED_COUNT} />;
}

export async function categoryName(id: string) {
  const normalized = id.toLowerCase();
  const categories = await getCategories();
  return (
    categories.find((category) => category.id.toLowerCase() === normalized)
      ?.name ?? null
  );
}
