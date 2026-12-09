'use client';

import { useLinkStatus } from 'next/link';

export function NavPendingMarker() {
  const { pending } = useLinkStatus();

  return pending ? <span hidden data-nav-pending /> : null;
}
