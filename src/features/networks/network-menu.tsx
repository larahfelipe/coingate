'use client';

import {
  type FilterOverflowItem,
  FilterOverflowMenu,
} from '@/components/data/filter-overflow-menu';

export type NetworkLink = FilterOverflowItem;

export function NetworkMenu({
  links,
  active,
  resetHref,
  resetLabel = 'All networks',
}: {
  links: NetworkLink[];
  active?: string;
  resetHref?: string;
  resetLabel?: string;
}) {
  return (
    <FilterOverflowMenu
      items={links}
      active={active}
      triggerLabel={`All ${links.length} networks`}
      heading="Networks"
      searchPlaceholder="Search networks…"
      emptyLabel="No networks match your search."
      resetHref={resetHref}
      resetLabel={resetLabel}
    />
  );
}
