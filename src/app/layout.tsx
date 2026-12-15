import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';

import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { SITE } from '@/lib/site';
import { cn } from '@/lib/utils';
import { AppProvider } from '@/providers/app-provider';

import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: {
    default: `${SITE.name} — crypto prices, DEX analytics & DeFi TVL`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fcfcfd' },
    { media: '(prefers-color-scheme: dark)', color: '#111114' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={cn(
          geistSans.variable,
          geistMono.variable,
          'flex min-h-dvh flex-col font-sans',
        )}
      >
        <AppProvider>
          <a
            href="#main"
            className="sr-only z-[60] rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground outline-none focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Skip to content
          </a>

          <SiteHeader />

          <main
            id="main"
            tabIndex={-1}
            className="container-page flex-1 focus:outline-none"
          >
            {children}
          </main>

          <SiteFooter />
        </AppProvider>
      </body>
    </html>
  );
}
