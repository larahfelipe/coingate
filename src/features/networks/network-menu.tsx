'use client';

import Link from 'next/link';

import { ChevronDown } from 'lucide-react';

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
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 shrink-0 rounded-full bg-card text-xs"
        >
          {`All ${links.length} networks`}

          <ChevronDown aria-hidden="true" />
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
