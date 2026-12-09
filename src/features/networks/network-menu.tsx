'use client';

import { startTransition, useOptimistic } from 'react';

import Link from 'next/link';

import { ChevronDown, LoaderCircle } from 'lucide-react';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';
import { cn } from '@/lib/utils';

export type NetworkLink = { id: string; name: string; href: string };

export function NetworkMenu({
  links,
  active,
}: {
  links: NetworkLink[];
  active?: string;
}) {
  // Choosing a network closes the menu and unmounts its links, so
  // useLinkStatus can't report the navigation. An optimistic update made in
  // the same event as the navigation shares its transition, so React reverts
  // it when the new page commits.
  const [pending, setPending] = useOptimistic(false);

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 shrink-0 rounded-full bg-card text-xs"
        >
          {`All ${links.length} networks`}

          {pending ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin" />

              <span hidden data-nav-pending />
            </>
          ) : (
            <ChevronDown aria-hidden="true" />
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        className="max-h-80 w-64 overflow-y-auto"
      >
        <DropdownMenuLabel>Networks</DropdownMenuLabel>

        <DropdownMenuSeparator />

        {links.map((link) => (
          <DropdownMenuItem key={link.id} asChild>
            <Link
              href={link.href}
              onNavigate={
                link.id === active
                  ? undefined
                  : () => startTransition(() => setPending(true))
              }
              aria-current={link.id === active ? 'page' : undefined}
              className={cn(
                link.id === active && 'font-medium text-foreground',
              )}
            >
              {link.name}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
