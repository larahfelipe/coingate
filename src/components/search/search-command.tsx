'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import dynamic from 'next/dynamic';

import * as Dialog from '@radix-ui/react-dialog';
import { LoaderCircle, Search } from 'lucide-react';

import { SectionBoundary } from '@/components/data/section-boundary';
import { Hint } from '@/components/ui';
import { OPEN_SEARCH_EVENT } from '@/lib/search-events';

const loadSearchPanel = () =>
  import('./search-panel').then((module) => module.SearchPanel);

const preloadSearchPanel = () => {
  void loadSearchPanel().catch(() => {});
};

const SearchPanel = dynamic(loadSearchPanel, {
  ssr: false,
  loading: () => (
    <div
      role="status"
      aria-busy="true"
      className="flex h-12 items-center gap-2.5 px-4 text-sm text-muted-foreground"
    >
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      Loading search…
    </div>
  ),
});

const subscribeToPlatform = () => () => {};
const isApplePlatform = () => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

function usePlatformShortcut() {
  const apple = useSyncExternalStore(
    subscribeToPlatform,
    isApplePlatform,
    () => null,
  );
  if (apple === null) return null;
  return apple ? '⌘K' : 'Ctrl K';
}

export function SearchCommand() {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState({ id: 0, initialQuery: '' });
  const openerRef = useRef<HTMLElement | null>(null);
  const navigatingRef = useRef(false);
  const openRef = useRef(open);
  const shortcut = usePlatformShortcut();

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const openWith = (query: string) => {
      openerRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      navigatingRef.current = false;
      setSession((current) => ({ id: current.id + 1, initialQuery: query }));
      setOpen(true);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');

      if (
        event.key.toLowerCase() === 'k' &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey
      ) {
        event.preventDefault();
        if (openRef.current) {
          setOpen(false);
        } else {
          openWith('');
        }
      } else if (
        event.key === '/' &&
        !openRef.current &&
        !typing &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        openWith('');
      }
    };

    const onOpenRequest = (event: Event) => {
      const query =
        event instanceof CustomEvent && typeof event.detail === 'string'
          ? event.detail
          : '';
      openWith(query);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
    };
  }, []);

  const handleOpenChange = (next: boolean) => {
    if (next) {
      navigatingRef.current = false;
      openerRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setSession((current) => ({ id: current.id + 1, initialQuery: '' }));
    }
    setOpen(next);
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Hint
        label={shortcut ? `Search (${shortcut})` : 'Search'}
        side="bottom"
        disabled={open}
      >
        <Dialog.Trigger
          onPointerEnter={preloadSearchPanel}
          onFocus={preloadSearchPanel}
          className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground outline-none transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 max-lg:size-9 max-lg:justify-center max-lg:px-0 max-sm:size-10 lg:w-56"
          aria-label="Search coins, exchanges and pools"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />

          <span className="max-lg:hidden">Search</span>

          {shortcut && (
            <kbd className="ml-auto rounded border bg-muted px-1.5 font-sans text-[0.7rem] font-medium max-lg:hidden">
              {shortcut}
            </kbd>
          )}
        </Dialog.Trigger>
      </Hint>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />

        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (navigatingRef.current) {
              event.preventDefault();
              return;
            }
            const opener = openerRef.current;
            if (opener && opener.isConnected) {
              event.preventDefault();
              opener.focus();
            }
          }}
          className="fixed top-3 left-1/2 z-50 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-popover shadow-2xl data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:top-[12dvh] sm:max-h-[70dvh]"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>

          <SectionBoundary
            key={session.id}
            compact
            title="Search could not load"
          >
            <SearchPanel
              key={session.id}
              initialQuery={session.initialQuery}
              onNavigate={() => {
                navigatingRef.current = true;
                setOpen(false);
              }}
            />
          </SectionBoundary>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
