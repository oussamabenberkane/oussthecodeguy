import "server-only";

// Automatic deletion of personal data. Off until the owner turns it on in
// Admin → Alerts, because it can't be undone. The privacy page reads the same
// switch and periods, so it always describes what really happens.

import { database } from "./database";

/** IP addresses and raw browser strings are cleared from visits after this many days. */
export const IP_DAYS = 90;
/** Ask Ouss questions and replies are deleted after this many months. */
export const CHAT_MONTHS = 12;

let lastRun = "";

export async function autoDeleteOn(): Promise<boolean> {
  const db = database();
  if (!db) return false;
  try {
    const [row] = await db<{ on: boolean }[]>`
      select value = 'true'::jsonb as on from admin_settings where key = 'auto_delete'`;
    return row?.on ?? false;
  } catch {
    return false;
  }
}

export async function setAutoDelete(on: boolean) {
  const db = database();
  if (!db) throw new Error("Database is not configured");
  await db`insert into admin_settings (key, value) values ('auto_delete', to_jsonb(${on}::boolean))
    on conflict (key) do update set value = excluded.value`;
  lastRun = "";
}

/** What the next run would remove, for the admin switch. */
export async function dueForDeletion(): Promise<{ visits: number; chats: number }> {
  const db = database();
  if (!db) return { visits: 0, chats: 0 };
  const [row] = await db<{ visits: number; chats: number }[]>`
    select (select count(*)::int from sessions
              where started_at < now() - make_interval(days => ${IP_DAYS})
                and (ip is not null or user_agent is not null)) as visits,
           (select count(*)::int from chat_logs
              where created_at < now() - make_interval(months => ${CHAT_MONTHS})) as chats`;
  return row;
}

/** Runs at most once a day across all instances, and only when switched on. Never throws. */
export async function applyRetention() {
  const today = new Date().toISOString().slice(0, 10);
  if (lastRun === today) return;
  const db = database();
  if (!db) return;
  try {
    lastRun = today;
    // Sign-in attempts are only needed for a day; they are not visitor records.
    await db`delete from login_attempts where created_at < now() - interval '7 days'`.catch(() => {});
    if (!(await autoDeleteOn())) return;
    await db`update sessions set ip = null, user_agent = null
      where started_at < now() - make_interval(days => ${IP_DAYS}) and (ip is not null or user_agent is not null)`;
    await db`update visitors set last_ip = null, last_user_agent = null
      where last_seen < now() - make_interval(days => ${IP_DAYS}) and (last_ip is not null or last_user_agent is not null)`;
    await db`delete from chat_logs where created_at < now() - make_interval(months => ${CHAT_MONTHS})`;
  } catch (err) {
    console.error("[retention] failed:", err instanceof Error ? err.message : err);
  }
}
