// Signed-in frame shared by every admin page: sidebar on desktop, slim top bar
// on small screens (admin.css switches at 780px).

import Link from "next/link";
import type { ReactNode } from "react";
import { unreadAlertCount } from "@/lib/alerts";
import { LogoutButton } from "./controls";
import { OwnerMark } from "./owner-mark";

export type AdminSection = "analytics" | "outreach" | "chat" | "alerts" | "content";

const NAV: { id: AdminSection; href: string; label: string; icon: string }[] = [
  { id: "analytics", href: "/admin", label: "Analytics", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { id: "outreach", href: "/admin/outreach", label: "Outreach", icon: "M21 4 3 11l7 2.5L12.5 21 21 4zM10 13.5 21 4" },
  { id: "chat", href: "/admin/chat", label: "Ask Ouss", icon: "M4 5h16v11H10l-4 4v-4H4z" },
  { id: "alerts", href: "/admin/alerts", label: "Alerts", icon: "M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" },
  { id: "content", href: "/admin/content", label: "Content", icon: "M5 4h10l4 4v12H5zM14 4v5h5M8.5 13h7M8.5 16.5h5" },
];

export default async function AdminShell({
  active,
  children,
}: {
  active: AdminSection;
  children: ReactNode;
}) {
  const unread = await unreadAlertCount();

  return (
    <div className="adm-shell">
      <OwnerMark />
      <aside className="adm-side">
        <div className="adm-brand">
          <Link href="/admin" className="adm-mark" dir="ltr" aria-label="Admin home">
            Ouss<span>.</span>
          </Link>
          <small>Site admin</small>
        </div>

        <nav className="adm-nav" aria-label="Admin sections">
          {NAV.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active === item.id ? "page" : undefined}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={item.icon} />
              </svg>
              {item.label}
              {item.id === "alerts" && unread > 0 && (
                <b className="adm-badge" aria-label={`${unread} unread`}>
                  {unread > 99 ? "99+" : unread}
                </b>
              )}
            </Link>
          ))}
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
