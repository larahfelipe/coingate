'use client';

import { useLinkStatus } from 'next/link';

/**
 * Place inside a `<Link>` in a `[data-nav-group]`. While the link's navigation
 * is pending it renders the hidden marker that the `nav-pending` and
 * `nav-superseded` variants in globals.css select on, so the selected style
 * moves on click instead of when the next page commits.
 */
export function NavPendingMarker() {
  const { pending } = useLinkStatus();

  return pending ? <span hidden data-nav-pending /> : null;
}
