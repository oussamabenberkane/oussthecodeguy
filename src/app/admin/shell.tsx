// Signed-in frame shared by every admin page: a slim top bar with a
// drawer on small screens, a sidebar that folds to icons from 781px (sidebar.tsx).

import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { openCounts, runningTimers } from "@/lib/admin-data";
import type { ActiveTimer } from "@/lib/work";
import { LogoutButton } from "./controls";
import { OwnerMark } from "./owner-mark";
import { Pending } from "./pending";
import { TimerChips } from "./projects/timer";
import { isMini, SIDE_COOKIE } from "./side-cookie";
import { Sidebar } from "./sidebar";

export type AdminSection = "home" | "projects" | "fitness" | "messages" | "analytics" | "outreach" | "chat" | "alerts" | "content";

const NAV: { id: AdminSection; href: string; label: string; icon: string }[] = [
  { id: "home", href: "/admin", label: "Home", icon: "M4 11 12 4l8 7v9h-5v-6H9v6H4z" },
  { id: "projects", href: "/admin/projects", label: "Projects", icon: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" },
  { id: "fitness", href: "/admin/fitness", label: "Fitness", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3v18M5.6 5.6c3.5 3.5 3.5 9.3 0 12.800M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.800" },
  { id: "messages", href: "/admin/messages", label: "Messages", icon: "M3 6h18v12H3zM3 7l9 7 9-7" },
  { id: "analytics", href: "/admin/analytics", label: "Analytics", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { id: "outreach", href: "/admin/outreach", label: "Outreach", icon: "M21 4 3 11l7 2.5L12.5 21 21 4zM10 13.5 21 4" },
  { id: "chat", href: "/admin/chat", label: "Ask Ouss", icon: "M4 5h16v11H10l-4 4v-4H4z" },
  { id: "alerts", href: "/admin/alerts", label: "Alerts", icon: "M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" },
  { id: "content", href: "/admin/content", label: "Content", icon: "M5 4h10l4 4v12H5zM14 4v5h5M8.5 13h7M8.5 16.5h5" },
];

export default async function AdminShell({
  active,
  children,
}: {
  /** Left out on pages that aren't in the sidebar, such as one visitor. */
  active?: AdminSection;
  children: ReactNode;
}) {
  const [counts, timers, jar]: [
    Partial<Record<AdminSection, number>>,
    ActiveTimer[],
    Awaited<ReturnType<typeof cookies>>,
  ] = await Promise.all([
    openCounts(),
    runningTimers(),
    cookies(),
  ]);

  return (
    <div className="adm-shell">
      <OwnerMark />
      <Sidebar
        saved={isMini(jar.get(SIDE_COOKIE)?.value)}
        title={NAV.find((item) => item.id === active)?.label ?? "Admin"}
        unseen={Object.values(counts).reduce((sum, n) => sum + n, 0)}
        timer={<TimerChips active={timers} />}
      >
        <nav className="adm-nav" aria-label="Admin sections">
          {NAV.map((item) => {
            const open = counts[item.id] ?? 0;
            return (
            <Link
              key={item.id}
              href={item.href}
              data-tip={open > 0 ? `${item.label} · ${open} new` : item.label}
              aria-current={active === item.id ? "page" : undefined}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={item.icon} />
              </svg>
              <span className="adm-word">{item.label}</span>
              <Pending />
              {open > 0 && (
                <b className="adm-badge" aria-label={`${open} new`}>
                  {open > 99 ? "99+" : open}
                </b>
              )}
            </Link>
            );
          })}
        </nav>

        <div className="adm-side-foot">
          <Link href="/" target="_blank" rel="noreferrer" data-tip="View site">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" />
            </svg>
            <span className="adm-word">View site</span>
          </Link>
          <LogoutButton />
        </div>
      </Sidebar>
      <div className="adm-main">{children}</div>
    </div>
  );
}
