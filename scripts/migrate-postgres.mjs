// Run before opening the new site to writes. Only portfolio tables are in scope.
import { spawnSync } from "node:child_process";

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key || !process.env.SUPABASE_URL) throw new Error("Missing source configuration");
const sql = ["begin;", "set local timezone = 'UTC';"];
for (const table of ["visitors", "sessions", "events", "chat_logs"]) {
  const rows = [];
  let count;
  do {
    const url = new URL('/rest/v1/' + table, process.env.SUPABASE_URL);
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
  console.log(table, rows.length);
  const hex = Buffer.from(JSON.stringify(rows)).toString("hex");
  sql.push(`
    create temp table src_${table} on commit drop as
      select * from jsonb_populate_recordset(null::${table},
        convert_from(decode('${hex}','hex'),'UTF8')::jsonb);
    insert into ${table} select * from src_${table} on conflict (id) do nothing;
    do $$ begin
      if (select count(*) from ${table}) <> ${count}
        or exists (select * from src_${table} except select * from ${table})
      then raise exception 'Mismatch in ${table}'; end if;
    end $$;`);
  if (["events", "chat_logs"].includes(table)) {
    sql.push(`select setval(pg_get_serial_sequence('${table}','id'),coalesce(max(id),1),max(id) is not null) from ${table};`);
  }
}
sql.push("commit;");
const result = spawnSync("ssh", ["personal",
  "cd /opt/portfolio && docker compose exec -T db psql -X -q -v ON_ERROR_STOP=1 -U postgres portfolio"],
  { input: sql.join("\n"), encoding: "utf8" });
if (result.status !== 0) throw new Error(result.stderr?.split("\n")[0] || "SSH failed");
console.log("Verified and committed");
