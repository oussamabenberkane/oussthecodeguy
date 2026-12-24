// What every page of the projects workspace checks first: signed in, a database,
// and its tables. Also the tabs at the top of each page.

import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import type { Db } from "@/lib/work-data";
import { Pending } from "../pending";
import { Notice } from "../ui";

/** Once the tables are there they stay, so each server instance only looks until it finds them. */
let migrated = false;

export async function ready(): Promise<{ db: Db; notice?: undefined } | { db?: undefined; notice: ReactNode }> {
  if (!(await isCmsAdmin())) redirect("/admin");
  const db = database();
  if (!db) {
    return {
      notice: (
        <Notice title="No database connected">
          <p>
            Set <code>DATABASE_URL</code> in the server environment, then restart the server.
          </p>
        </Notice>
      ),
    };
  }
  if (!migrated) {
    const [row] = await db<{ there: boolean }[]>`select to_regclass('work_quotes') is not null as there`;
    migrated = row.there;
  }
  if (migrated) return { db };
  return {
    notice: (
      <Notice title="Projects need a database update">
        <p>The tables for this page don&apos;t exist yet. Run this once, then reload:</p>
        <ul>
          <li>
            <code>node --env-file=.env.local scripts/apply-admin-migration.mjs</code>
          </li>
        </ul>
      </Notice>
    ),
  };
}

const TABS = [
  { id: "projects", href: "/admin/projects", label: "Projects" },
  { id: "time", href: "/admin/projects/time", label: "Time" },
  { id: "quotes", href: "/admin/projects/quotes", label: "Devis" },
] as const;

export function Tabs({ active }: { active: (typeof TABS)[number]["id"] }) {
  return (
    <nav className="adm-seg" aria-label="Projects sections">
      {TABS.map((tab) => (
        <Link key={tab.id} href={tab.href} aria-current={tab.id === active ? "true" : undefined}>
          {tab.label}
          <Pending />
        </Link>
      ))}
    </nav>
  );
}

/** Hours worked per day: one bar each, the figure on hover, two guides for scale. */
export function HoursChart({ days }: { days: { day: string; label: string; seconds: number; text: string }[] }) {
  const top = Math.max(1, Math.ceil(Math.max(...days.map((d) => d.seconds)) / 3600));
  const max = top % 2 && top > 1 ? top + 1 : top;
  const total = days.reduce((n, d) => n + d.seconds, 0);
  return (
    <figure className="wk-chart" data-dense={days.length > 31 || undefined}>
      <div className="wk-plot" role="img" aria-label={`Hours per day, ${(total / 3600).toFixed(1)} in total`}>
        <span className="wk-guide" style={{ bottom: "100%" }}>
          {max}h
        </span>
        <span className="wk-guide" style={{ bottom: "50%" }}>
          {max / 2}h
        </span>
        {days.map((d) => (
          <div key={d.day} className="wk-col">
            <i style={{ height: `${(d.seconds / 3600 / max) * 100}%` }} data-none={d.seconds === 0 || undefined} />
            <span className="wk-tip">
              <b>{d.text}</b> {d.label}
            </span>
          </div>
        ))}
      </div>
      <figcaption>
        <span>{days[0]?.label}</span>
        <span>{days.at(-1)?.label}</span>
      </figcaption>
    </figure>
  );
}
