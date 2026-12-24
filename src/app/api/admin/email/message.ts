import type { database } from "@/lib/database";

export interface ContactMessage {
  id: string;
  message: string;
  reply_to: string | null;
  lang: string | null;
  created_at: Date;
}

/** One message from the contact popup, or null if there is no such id. */
export async function findMessage(db: NonNullable<ReturnType<typeof database>>, id: unknown) {
  if (!/^\d{1,18}$/.test(String(id))) return null;
  const [row] = await db<ContactMessage[]>`
    select id::text as id, message, reply_to, lang, created_at
    from contact_messages where id = ${String(id)}`;
  return row ?? null;
}
