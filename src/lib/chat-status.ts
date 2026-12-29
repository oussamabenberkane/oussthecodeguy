// Which of the three models answered Ask Ouss last, shown in the chat's header.
// Kept in the database, as each server instance has its own memory.
import "server-only";
import { modelChain } from "@/lib/ai";
import { database } from "@/lib/database";

/** An older answer says nothing about now: the first model is tried again. */
const FRESH_MS = 15 * 60_000;
const READ_MS = 10_000; // open chats all ask, so read the database at most this often

export interface ModelInUse {
  slot: number;
  of: number;
  name: string;
}

export function modelInUse(model: string): ModelInUse {
  const chain = modelChain(true);
  return { slot: Math.max(0, chain.indexOf(model)) + 1, of: chain.length, name: model.slice(model.indexOf("/") + 1) };
}

let read: { at: number; model: string } | undefined;

export async function saveModel(model: string) {
  read = { at: Date.now(), model };
  const db = database();
  if (!db) return;
  await db`insert into admin_settings (key, value)
    values ('chat_model', ${JSON.stringify({ model, at: Date.now() })}::text::jsonb)
    on conflict (key) do update set value = excluded.value`.catch(() => {});
}

export async function lastModel(): Promise<ModelInUse> {
  const first = modelChain(true)[0];
  if (!read || Date.now() - read.at > READ_MS) {
    const db = database();
    const rows = db ? await db<{ value: { model?: string; at?: number } }[]>`
      select value from admin_settings where key = 'chat_model'`.catch(() => []) : [];
    const saved = rows[0]?.value;
    const fresh = saved?.model && Date.now() - (saved.at ?? 0) < FRESH_MS;
    read = { at: Date.now(), model: fresh ? saved.model! : first };
  }
  return modelInUse(read.model);
}
