// Signed-in frame shared by every admin page: sidebar on desktop, slim top bar
// on small screens (admin.css switches at 780px).

import Link from "next/link";
import type { ReactNode } from "react";
import { LogoutButton } from "./controls";

export default function AdminShell({
  active,
  children,
}: {
  active: "analytics" | "content";
  children: ReactNode;
}) {
  return (
    <div className="adm-shell">
      <aside className="adm-side">
        <div className="adm-brand">
          <Link href="/admin" className="adm-mark" dir="ltr" aria-label="Admin home">
            Ouss<span>.</span>
          </Link>
          <small>Site admin</small>
        </div>

        <nav className="adm-nav" aria-label="Admin sections">
          <Link href="/admin" aria-current={active === "analytics" ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
            </svg>
            Analytics
          </Link>
          <Link href="/admin/content" aria-current={active === "content" ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 4h10l4 4v12H5zM14 4v5h5M8.5 13h7M8.5 16.5h5" />
            </svg>
            Content
          </Link>
        </nav>

        <div className="adm-side-foot">
          <Link href="/" target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" />
            </svg>
            View site
          </Link>
          <LogoutButton />
        </div>
      </aside>
      <div className="adm-main">{children}</div>
    </div>
  );
}
