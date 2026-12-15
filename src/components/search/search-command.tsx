'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import * as Dialog from '@radix-ui/react-dialog';
import { Search } from 'lucide-react';

import { Hint } from '@/components/ui';
import { OPEN_SEARCH_EVENT } from '@/lib/search-events';

import { SearchPanel } from './search-panel';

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
  const [initialQuery, setInitialQuery] = useState('');
  const shortcut = usePlatformShortcut();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');

      if (
        (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) ||
        (event.key === '/' && !typing)
      ) {
        event.preventDefault();
        setInitialQuery('');
        setOpen((value) => !value);
      }
    };
    const onOpenRequest = (event: Event) => {
      setInitialQuery(
        event instanceof CustomEvent && typeof event.detail === 'string'
          ? event.detail
          : '',
      );
      setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpenRequest);
    };
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Hint label={shortcut ? `Search (${shortcut})` : 'Search'} side="bottom">
        <Dialog.Trigger
          className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground outline-none transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:size-9 max-sm:justify-center max-sm:px-0 sm:w-56"
          aria-label="Search coins, exchanges and pools"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />

          <span className="max-sm:hidden">Search</span>

          {shortcut && (
            <kbd className="ml-auto rounded border bg-muted px-1.5 font-sans text-[0.7rem] font-medium max-sm:hidden">
              {shortcut}
            </kbd>
          )}
        </Dialog.Trigger>
      </Hint>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />

        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[10vh] left-1/2 z-50 flex max-h-[75vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-popover shadow-2xl data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:top-[12vh] sm:max-h-[70vh]"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>

          {open && (
            <SearchPanel
              initialQuery={initialQuery}
              onNavigate={() => setOpen(false)}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
