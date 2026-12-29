// What Ask Ouss knows from the database: the owner's age, and the corrections
// written on replies marked wrong in the admin.
import "server-only";
import { database } from "@/lib/database";
import type { ChatFacts } from "@/lib/chat-context";

const MAX_CORRECTIONS = 30;

/** Never throws: without them the assistant still answers, only knowing less. */
export async function chatFacts(): Promise<ChatFacts> {
  const db = database();
  if (!db) return {};
  const [born, corrections] = await Promise.all([
    // Kept in the database, not in the code: the repository is public.
    db<{ value: unknown }[]>`select value from admin_settings where key = 'chat_birthdate'`
      .then(([row]) => (typeof row?.value === "string" ? row.value : undefined))
      .catch(() => undefined),
    db<{ question: string; note: string }[]>`
      select left(c.question, 200) as question, f.note
      from chat_flags f join chat_logs c on c.id = f.chat_id
      where coalesce(trim(f.note), '') <> ''
      order by f.created_at desc limit ${MAX_CORRECTIONS}`.catch(() => []),
  ]);
  return { born, corrections: [...corrections] };
}
