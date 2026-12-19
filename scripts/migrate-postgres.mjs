// One-off: applies db/*.sql to the target Postgres (if empty) and copies the portfolio
// analytics tables from Supabase. Run before the code that reads DATABASE_URL goes live.
//   node --env-file=.env.local scripts/migrate-postgres.mjs
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DATABASE_URL (use the unpooled URL).
// Inserts missing IDs only and aborts on count mismatches.
import { readFileSync } from "node:fs";
import postgres from "postgres";

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const target = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!key || !process.env.SUPABASE_URL || !target) throw new Error("Missing source or target configuration");
const sql = postgres(target, { max: 1, onnotice: () => {} });

const [{ present }] = await sql`select to_regclass('public.visitors') is not null as present`;
if (!present) {
  for (const file of ["db/01.sql", "db/02.sql"]) {
    // 01.sql creates a role and grants for the Docker setup; the app uses the owner role on a managed database.
    const text = readFileSync(file, "utf8").replace(/^(create role portfolio login;|grant .* to portfolio;)$/gm, "");
    await sql.unsafe(text);
    console.log("applied", file);
  }
}

const counts = {};
for (const table of ["visitors", "sessions", "events", "chat_logs"]) {
  const rows = [];
  let count;
  do {
    const url = new URL("/rest/v1/" + table, process.env.SUPABASE_URL);
    url.search = new URLSearchParams({ order: "id.asc", offset: String(rows.length), limit: "500" });
    const res = await fetch(url, {
      headers: { apikey: key, Authorization: "Bearer " + key, Prefer: "count=exact" },
      redirect: "error",
    });
    if (!res.ok) throw new Error(table + " HTTP " + res.status);
    const total = Number(res.headers.get("content-range")?.split("/")[1]);
    count ??= total;
    const batch = await res.json();
    if (!Number.isInteger(total) || total !== count || (!batch.length && rows.length < count))
      throw new Error(table + " changed during export, retry");
    rows.push(...batch);
  } while (rows.length < count);
  counts[table] = { rows, count };
  console.log("exported", table, count);
}

await sql.begin(async (tx) => {
  await tx`set local timezone = 'UTC'`;
  for (const [table, { rows, count }] of Object.entries(counts)) {
    const json = JSON.stringify(rows);
    await tx.unsafe(
      `insert into ${table} select * from jsonb_populate_recordset(null::${table}, $1::text::jsonb) on conflict (id) do nothing`,
      [json],
    );
    const [{ n }] = await tx.unsafe(`select count(*)::int as n from ${table}`);
    const [{ missing }] = await tx.unsafe(
      `select count(*)::int as missing from (select * from jsonb_populate_recordset(null::${table}, $1::text::jsonb)
       except select * from ${table}) m`,
      [json],
    );
    if (n !== count || missing) throw new Error(`Mismatch in ${table}: target ${n}, source ${count}, missing ${missing}`);
    if (["events", "chat_logs"].includes(table))
      await tx.unsafe(
        `select setval(pg_get_serial_sequence('${table}','id'), coalesce(max(id),1), max(id) is not null) from ${table}`,
      );
    console.log("verified", table, n);
  }
});
await sql.end();
console.log("Verified and committed");
