// Applies db/04.sql to db/10.sql (admin tables, contact messages, sign-in limits, projects, fitness, own chats, chat notes, chat ratings). Idempotent.
//   node --env-file=.env.local scripts/apply-admin-migration.mjs
import { readFileSync } from "node:fs";
import postgres from "postgres";
const target = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!target) throw new Error("Missing DATABASE_URL");
const sql = postgres(target, { max: 1, onnotice: () => {} });
for (const file of ["db/04.sql", "db/05.sql", "db/06.sql", "db/07.sql", "db/08.sql", "db/09.sql", "db/10.sql"]) {
  await sql.begin((tx) => tx.unsafe(readFileSync(file, "utf8")));
  console.log(`applied ${file}`);
}
await sql.end();
