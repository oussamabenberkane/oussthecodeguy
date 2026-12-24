// Applies db/04.sql and db/05.sql (admin tables, contact messages, sign-in limits). Idempotent.
//   node --env-file=.env.local scripts/apply-admin-migration.mjs
import { readFileSync } from "node:fs";
import postgres from "postgres";
const target = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!target) throw new Error("Missing DATABASE_URL");
const sql = postgres(target, { max: 1, onnotice: () => {} });
for (const file of ["db/04.sql", "db/05.sql"]) {
  await sql.begin((tx) => tx.unsafe(readFileSync(file, "utf8")));
  console.log(`applied ${file}`);
}
await sql.end();
