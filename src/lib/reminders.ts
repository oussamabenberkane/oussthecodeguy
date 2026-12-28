import "server-only";

// What the schedule in vercel.json runs every half hour: a warning about a timer
// that was probably forgotten, and one morning message with what is due. Each is
// an alert, so it shows in Admin > Alerts, is emailed when that is switched on,
// and is never raised twice, however often this runs.

import { raiseAlert } from "./alerts";
import { database } from "./database";
import { TZ } from "./timezone";
import { addDays, dueLabel, FORGOTTEN_SECONDS, hours } from "./work";
import { activeTimers, dueItems, notMigrated, today } from "./work-data";

const MORNING = 8;

export async function runReminders(now = new Date()): Promise<void> {
  const db = database();
  if (!db) return;

  try {
    for (const timer of await activeTimers(db)) {
      if (timer.paused || timer.target || timer.seconds < FORGOTTEN_SECONDS) continue;
      await raiseAlert({
        kind: "work",
        ref: `timer:${timer.id}`,
        title: `Is your timer still meant to be on?`,
        body: `It has been running on ${timer.project} for ${hours(timer.seconds)}. If you forgot it, stop it and correct the end time.`,
      });
    }
  } catch (err) {
    if (notMigrated(err)) return;
    throw err;
  }

  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(now));
  if (hour < MORNING) return;

  const day = today();
  const tomorrow = addDays(day, 1);
  const items = await dueItems(db, tomorrow);
  // Late work is listed with the rest, but on its own it only comes back on Sundays.
  const fresh = items.some((item) => item.due >= day);
  const sunday = new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
  if (!items.length || (!fresh && !sunday)) return;

  await raiseAlert({
    kind: "work",
    ref: `due:${day}`,
    title: items.length === 1 ? `${dueLabel(items[0].due, day)}: ${items[0].title}` : `${items.length} things are due`,
    body: items
      .slice(0, 15)
      .map((i) => {
        const when = i.what === "quote" ? (i.due === day ? "Expires today" : "Expires tomorrow") : dueLabel(i.due, day);
        return `- ${when}: ${i.title}${i.project ? ` (${i.project})` : ""}`;
      })
      .join("\n"),
  });
}
