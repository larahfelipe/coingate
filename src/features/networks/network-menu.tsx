'use client';

import {
  type FilterOverflowItem,
  FilterOverflowMenu,
} from '@/components/data/filter-overflow-menu';

export function NetworkMenu({
  links,
  active,
  resetHref,
  resetLabel = 'All networks',
}: {
  links: FilterOverflowItem[];
  active?: string;
  resetHref?: string;
  resetLabel?: string;
}) {
  return (
    <FilterOverflowMenu
      items={links}
      active={active}
      triggerLabel={`All ${links.length} networks`}
      shortTriggerLabel={`All (${links.length})`}
      heading="Networks"
      searchPlaceholder="Search networks…"
      emptyLabel="No networks match your search."
      resetHref={resetHref}
      resetLabel={resetLabel}
    />
  );
}
