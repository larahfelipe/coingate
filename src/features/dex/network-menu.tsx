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
import { type DexNetwork } from '@/types';

import { dexHref, type DexTab } from './dex-params';

export function NetworkMenu({
  networks,
  active,
  tab,
}: {
  networks: DexNetwork[];
  active?: string;
  tab: DexTab;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 shrink-0 rounded-full bg-card text-xs"
        >
          {`All ${networks.length} networks`}

          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        className="max-h-80 w-64 overflow-y-auto"
      >
        <DropdownMenuLabel>Networks</DropdownMenuLabel>

        <DropdownMenuSeparator />

        {networks.map((network) => (
          <DropdownMenuItem key={network.id} asChild>
            <Link
              href={dexHref({ network: network.id, tab })}
              aria-current={network.id === active ? 'page' : undefined}
              className={cn(
                network.id === active && 'font-medium text-foreground',
              )}
            >
              {network.name}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
