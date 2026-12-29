// What Ask Ouss knows from the database: the owner's birth date, and the notes he
// wrote on replies marked wrong in the admin.
import "server-only";
import { askModel } from "@/lib/ai";
import { NOTE_INSTRUCTIONS, noteInput, parseNote, plainWords, type Note } from "@/lib/chat-notes";
import { database } from "@/lib/database";

type Db = NonNullable<ReturnType<typeof database>>;

/** Never throws: without them the assistant still answers, only knowing less. */
export async function chatFacts(): Promise<{ born?: string; notes: Note[] }> {
  const db = database();
  if (!db) return { notes: [] };
  const [born, notes] = await Promise.all([
    // Kept in the database, not in the code: the repository is public.
    db<{ value: unknown }[]>`select value from admin_settings where key = 'chat_birthdate'`
      .then(([row]) => (typeof row?.value === "string" ? row.value : undefined))
      .catch(() => undefined),
    db<Note[]>`select note, words from chat_notes where kind = 'answer' order by updated_at desc limit 500`
      .then((rows) => [...rows])
      .catch(() => []),
  ]);
  return { born, notes };
}

/**
 * Makes a flag's note ready for matching. It is saved in the owner's own words
 * first, so it works even when no model answers.
 */
export async function prepareNote(db: Db, token: string | null, chatId: number, note: string, question: string) {
  await db`insert into chat_notes (chat_id, note, words) values (${chatId}, ${note}, ${plainWords(question, note)})
    on conflict (chat_id) do update
      set note = excluded.note, words = excluded.words, kind = 'answer', updated_at = now()`;
  if (!token) return;
  try {
    const { text } = await askModel(token, {
      instructions: NOTE_INSTRUCTIONS,
      input: noteInput(question, note),
      maxTokens: 1500,
    });
    const ready = parseNote(text, note);
    if (!ready) return;
    // Only if he hasn't changed or cleared it meanwhile.
    await db`update chat_notes set note = ${ready.note}, words = ${ready.words}, kind = ${ready.kind}, updated_at = now()
      where chat_id = ${chatId} and note = ${note}`;
  } catch (err) {
    console.warn("[chat] note kept as written:", err instanceof Error ? err.message : err);
  }
}
