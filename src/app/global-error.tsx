'use client';

import { useEffect } from 'react';

type GlobalErrorProps = {
  error: (Error & { digest?: string }) | unknown;
  reset: () => void;
};

function readDigest(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'digest' in error) {
    const digest = (error as { digest?: unknown }).digest;
    return typeof digest === 'string' && digest ? digest : undefined;
  }
  return undefined;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const digest = readDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-background p-6 font-sans text-foreground antialiased">
        <main
          role="alert"
          className="flex max-w-md flex-col items-center gap-4 rounded-xl border bg-card p-6 text-center shadow-sm"
        >
          <h1 className="text-lg font-semibold">Something went wrong</h1>

          <p className="text-sm text-muted-foreground">
            An unexpected error interrupted the application. Try reloading the
            page.
          </p>

          {digest && (
            <p className="font-mono text-xs text-muted-foreground">
              {`Reference: ${digest}`}
            </p>
          )}

          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border bg-background px-4 text-sm font-medium hover:bg-accent"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
