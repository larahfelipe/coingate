import { Suspense } from 'react';

import { SectionBoundary } from '@/components/data/section-boundary';
import { SearchCommand } from '@/components/search/search-command';
import { Skeleton } from '@/components/ui';

import { GlobalTicker } from './global-ticker';
import { Logo } from './logo';
import { MainNav } from './main-nav';
import { ThemeToggle } from './theme-toggle';

function TickerFallback() {
  return (
    <div className="flex items-center gap-6" aria-hidden="true">
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-3 w-28 shrink-0" />
      ))}
    </div>
  );
}

export function SiteHeader() {
  return (
    <>
      <div className="border-b text-xs">
        <div className="container-page flex h-9 items-center overflow-x-auto scrollbar-none">
          <SectionBoundary title="Global market data is unavailable." compact>
            <Suspense fallback={<TickerFallback />}>
              <GlobalTicker />
            </Suspense>
          </SectionBoundary>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="container-page flex h-14 items-center gap-6">
          <Logo />

          <MainNav className="h-full max-md:hidden" />

          <div className="ml-auto flex items-center gap-1.5">
            <SearchCommand />

            <ThemeToggle />
          </div>
        </div>

        <MainNav
          variant="pills"
          className="overflow-x-auto border-t px-2 py-1.5 scrollbar-none md:hidden"
        />
      </header>
    </>
  );
}
