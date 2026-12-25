// /admin/projects/time — the time sheet: hours per day and per project for a
// period, every session, and the same thing as CSV or on paper.

import Link from "next/link";
import { addDays, asDay, dayLabel, daysBetween, hours } from "@/lib/work";
import { secondsPerDay, secondsPerProject, sessions, today, weekStart } from "@/lib/work-data";
import AdminShell from "../../shell";
import { Empty, Panel } from "../../ui";
import { barData, TopBar } from "../bar";
import { AddSession, SessionList } from "../controls";
import { HoursChart, ready } from "../ready";
import { Filter } from "./filter";
import { PrintButton } from "./print";
import { Hall } from "../theme";

export const dynamic = "force-dynamic";

const SHOWN = 200;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function TimePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { db, notice } = await ready();
  if (!db) return notice;

  const query = await searchParams;
  const day = today();
  const month = `${day.slice(0, 7)}-01`;
  const lastMonth = `${addDays(month, -1).slice(0, 7)}-01`;
  const presets = [
    { label: "This week", from: weekStart(day), to: day },
    { label: "This month", from: month, to: day },
    { label: "Last month", from: lastMonth, to: addDays(month, -1) },
  ];
  let from = asDay(one(query.from)) ?? presets[0].from;
  let to = asDay(one(query.to)) ?? day;
  if (from > to) [from, to] = [to, from];
  if (daysBetween(from, to) > 366) from = addDays(to, -366);
  const bar = await barData(db);
  const asked = one(query.project);
  const chosen = bar.all.find((p) => p.slug === asked || p.id === asked);
  const project = chosen?.id ?? null;
  const range = { from, to, project };

  const [days, split, list] = await Promise.all([
    secondsPerDay(db, range),
    secondsPerProject(db, range),
    sessions(db, range, SHOWN),
  ]);
  const projects = bar.all;
  const total = days.reduce((n, d) => n + d.seconds, 0);
  const worked = days.filter((d) => d.seconds > 0).length;
  const most = Math.max(1, ...split.map((s) => s.seconds));
  const name = chosen?.name;
  const link = (f: string, t: string) => `?${new URLSearchParams({ from: f, to: t, ...(chosen ? { project: chosen.slug } : {}) })}`;
  const period = from === to ? dayLabel(from, day) : `${dayLabel(from, day)} to ${dayLabel(to, day)}`;

  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page wk-page wk-one wk-sheet">
          <TopBar data={bar} current="time" />

          <div className="wk-toolbar">
            <div className="wk-title">
              <h1>Time</h1>
              <p>
                {period}
                {name ? `, ${name} only` : ""}.
              </p>
            </div>
            <div className="wk-export">
              {total > 0 && (
                <>
                  <a className="adm-btn" href={`/api/admin/work/export${link(from, to)}`} download>
                    Download CSV
                  </a>
                  <PrintButton />
                </>
              )}
              {projects.length > 0 && (
                <button type="button" className="adm-btn" popoverTarget="wk-add-session">
                  Add hours
                </button>
              )}
            </div>
          </div>
          <Filter>
            <span className="adm-seg">
              {presets.map((p) => (
                <Link
                  key={p.label}
                  href={link(p.from, p.to)}
                  aria-current={p.from === from && p.to === to ? "true" : undefined}
                >
                  {p.label}
                </Link>
              ))}
            </span>
            <label>
              <span>From</span>
              <input key={from} type="date" name="from" className="adm-select" defaultValue={from} />
            </label>
            <label>
              <span>To</span>
              <input key={to} type="date" name="to" className="adm-select" defaultValue={to} />
            </label>
            <label>
              <span>Project</span>
              <select key={project} name="project" className="adm-select" defaultValue={chosen?.slug ?? ""}>
                <option value="">All projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="adm-btn">
              Show
            </button>
          </Filter>

          {projects.length > 0 && (
            <div id="wk-add-session" popover="auto" className="wk-pop adm-panel">
              <header>
                <h3>Add a session by hand</h3>
              </header>
              <AddSession projects={projects.map(({ id, name }) => ({ id, name }))} today={day} />
            </div>
          )}

          {total === 0 ? (
            <Empty>Nothing was tracked in this period. Start a timer on a project, or add hours by hand.</Empty>
          ) : (
            <div className="wk-board" data-two="">
              <div className="wk-scroll wk-stacked">
                <Panel title="Hours per day">
                  <p className="adm-hero-num">
                    <strong>{hours(total)}</strong>
                    <span>
                      over {worked} {worked === 1 ? "day" : "days"}, {hours(total / worked)} a day
                    </span>
                  </p>
                  <HoursChart days={days.map((d) => ({ ...d, label: dayLabel(d.day, day), text: hours(d.seconds) }))} />
                </Panel>
                <Panel title="By project">
                  <ul className="adm-meters">
                    {split.map((s) => (
                      <li key={s.id}>
                        <span>{s.name}</span>
                        <span>{hours(s.seconds)}</span>
                        <span className="track" aria-hidden="true">
                          <i style={{ width: `${(s.seconds / most) * 100}%` }} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
              <section className="adm-panel wk-pane wk-side" aria-label="Sessions">
                <header>
                  <h3>Sessions</h3>
                  {list.length === SHOWN && <span>The latest {SHOWN}. The CSV has them all.</span>}
                </header>
                <div className="wk-scroll">
                  <SessionList sessions={list} today={day} named={!project} />
                </div>
              </section>
            </div>
          )}
        </main>
      </Hall>
    </AdminShell>
  );
}
