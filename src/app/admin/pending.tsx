"use client";

// Put inside a <Link> to a page that is built on each request: the link pulses
// from the click until the page arrives (admin.css), so a slow one isn't taken
// for a dead one.

import { useLinkStatus } from "next/link";

export function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="adm-pending" hidden /> : null;
}
