// /admin/fitness — the week, today's session, drills, progress, games and the coach.
// Everything is read here once; app.tsx has the tabs and the splash panel.

import localFont from "next/font/local";
import { Dela_Gothic_One } from "next/font/google";
import { redirect } from "next/navigation";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { loadFitness, type Db } from "@/lib/fitness-data";
import AdminShell from "../shell";
import { Notice } from "../ui";
import { FitnessApp } from "./app";
import { isTab } from "./tabs";
import "./fitness.css";

export const dynamic = "force-dynamic";

const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--fit-display" });
// Condensed, with figures of one width: for the clock, loads and scores.
const figures = localFont({
  src: [{ path: "../projects/fonts/sofia-sans-extra-condensed-900.woff2", weight: "900", style: "normal" }],
  variable: "--fit-figures",
});

/** Once the tables are there they stay, so each server instance only looks until it finds them. */
let migrated = false;
async function hasTables(db: Db): Promise<boolean> {
  if (migrated) return true;
  const [row] = await db<{ there: boolean }[]>`select to_regclass('fit_reviews') is not null as there`;
  return (migrated = row.there);
}

export default async function FitnessPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  if (!(await isCmsAdmin())) redirect("/admin");
  const db = database();
  if (!db) {
    return (
      <Notice title="No database connected">
        <p>
          Set <code>DATABASE_URL</code> in the server environment, then restart the server.
        </p>
      </Notice>
    );
  }
  if (!(await hasTables(db))) {
    return (
      <Notice title="Fitness needs a database update">
        <p>The database is missing the tables this page needs. Run this once, then reload:</p>
        <ul>
          <li>
            <code>node --env-file=.env.local scripts/apply-admin-migration.mjs</code>
          </li>
        </ul>
      </Notice>
    );
  }
  const [data, { tab }] = await Promise.all([loadFitness(db), searchParams]);
  return (
    <AdminShell active="fitness">
      <main className={`fit ${display.variable} ${figures.variable}`}>
        <FitnessApp server={data} first={isTab(tab) ? tab : "today"} />
      </main>
    </AdminShell>
  );
}
