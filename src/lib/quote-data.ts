import "server-only";

// Reads and writes for quotes, and the sender details every quote uses.

import { profile } from "./portfolio";
import { cleanLines, cleanProfile, cleanTexts, type Currency, type Quote, type QuoteProfile } from "./quote";
import { asUuid } from "./request";
import { today, type Db } from "./work-data";

type Row = Omit<Quote, "currency"> & { currency: string };

const columns = (db: Db) => db`
  id, number, project_id, status, lang, client_name, client_details, currency, tax_rate::float8 as tax_rate,
  deposit_percent, issued_on::text as issued_on, valid_until::text as valid_until, texts, lines`;

const read = (row: Row): Quote => ({
  ...row,
  currency: row.currency as Currency,
  texts: cleanTexts(row.texts),
  lines: cleanLines(row.lines),
});

/** By the number in its address, or by id. */
export async function findQuote(db: Db, ref: string): Promise<Quote | null> {
  const id = asUuid(ref);
  const [row] = await db<Row[]>`
    select ${columns(db)} from work_quotes where ${id ? db`id = ${id}` : db`number = ${ref.toUpperCase()}`}`;
  return row ? read(row) : null;
}

export async function listQuotes(db: Db, project?: string): Promise<Quote[]> {
  const rows = await db<Row[]>`
    select ${columns(db)} from work_quotes
    where ${project ? db`project_id = ${project}` : db`true`} order by created_at desc limit 200`;
  return rows.map(read);
}

export async function quoteProfile(db: Db): Promise<QuoteProfile> {
  const [row] = await db<{ value: unknown }[]>`select value from admin_settings where key = 'quote_profile'`;
  return cleanProfile(row?.value, profile);
}

export async function saveQuoteProfile(db: Db, next: QuoteProfile) {
  await db`insert into admin_settings (key, value) values ('quote_profile', ${JSON.stringify(next)}::text::jsonb)
    on conflict (key) do update set value = excluded.value`;
}

/** Saves a new quote under the next free number of the year: D-2026-001, D-2026-002… */
export async function createQuote(db: Db, quote: Omit<Quote, "id" | "number" | "status">): Promise<{ id: string; number: string }> {
  const prefix = `D-${today().slice(0, 4)}-`;
  for (let attempt = 0; ; attempt++) {
    try {
      const [row] = await db<{ id: string; number: string }[]>`
        insert into work_quotes (number, project_id, lang, client_name, client_details, currency, tax_rate,
                                 deposit_percent, issued_on, valid_until, texts, lines)
        select ${prefix} || lpad((coalesce(max(substring(number from ${prefix.length + 1}::int)::int), 0) + 1)::text, 3, '0'),
               ${quote.project_id}::uuid, ${quote.lang}, ${quote.client_name}, ${quote.client_details}, ${quote.currency},
               ${quote.tax_rate}::numeric, ${quote.deposit_percent}::int, ${quote.issued_on}::date, ${quote.valid_until}::date,
               ${JSON.stringify(quote.texts)}::text::jsonb, ${JSON.stringify(quote.lines)}::text::jsonb
        from work_quotes where number like ${`${prefix}%`} returning id, number`;
      return row;
    } catch (err) {
      // Someone else took the number in between.
      if ((err as { code?: string }).code !== "23505" || attempt >= 3) throw err;
    }
  }
}
