'use client';

import { type RefObject } from 'react';

import { ArrowRight } from 'lucide-react';

import { TokenIcon } from '@/components/data/token-icon';
import { cn } from '@/lib/utils';

import { type SearchResultGroup, type SearchResultItem } from './search-items';

type SearchResultsListProps = {
  listId: string;
  listRef: RefObject<HTMLUListElement | null>;
  groups: SearchResultGroup[];
  activeIndex: number;
  dimmed: boolean;
  optionId: (index: number) => string;
  onHighlight: (index: number) => void;
  onSelect: (item: SearchResultItem) => void;
};

export function SearchResultsList({
  listId,
  listRef,
  groups,
  activeIndex,
  dimmed,
  optionId,
  onHighlight,
  onSelect,
}: SearchResultsListProps) {
  if (groups.length === 0) return null;

  return (
    <ul
      ref={listRef}
      id={listId}
      role="listbox"
      aria-label="Results"
      className={cn(dimmed && 'opacity-50 transition-opacity')}
    >
      {groups.map(({ group, items }, groupIndex) => {
        const headingId = `${listId}-group-${groupIndex}`;

        return (
          <li
            key={group}
            role="group"
            aria-labelledby={headingId}
            className="pt-3 first:pt-0"
          >
            <p
              id={headingId}
              className="px-3 pb-1.5 text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase"
            >
              {group}
            </p>

            {items.map(({ item, index }) => {
              const selected = index === activeIndex;
              const ItemIcon = item.icon;

              return (
                <div
                  key={item.key}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  onPointerEnter={() => onHighlight(index)}
                  onClick={() => onSelect(item)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors max-sm:py-2.5',
                    selected && 'bg-accent',
                  )}
                >
                  {item.image !== undefined ? (
                    <TokenIcon src={item.image} name={item.title} size={22} />
                  ) : (
                    ItemIcon && (
                      <span className="grid size-[22px] shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                        <ItemIcon className="size-3.5" aria-hidden="true" />
                      </span>
                    )
                  )}

                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{item.title}</span>

                    {item.subtitle && (
                      <span className="ml-2 text-muted-foreground">
                        {item.subtitle}
                      </span>
                    )}
                  </span>

                  {item.meta && (
                    <span className="shrink-0 text-xs text-muted-foreground tabular">
                      {item.meta}
                    </span>
                  )}

                  {selected && (
                    <ArrowRight
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </li>
        );
      })}
    </ul>
  );
}
