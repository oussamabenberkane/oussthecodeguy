// Applies db/04.sql (campaigns, watchlist, chat_flags, alerts, admin_settings). Idempotent.
//   node --env-file=.env.local scripts/apply-admin-migration.mjs
import { readFileSync } from "node:fs";
import postgres from "postgres";
const target = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!target) throw new Error("Missing DATABASE_URL");
const sql = postgres(target, { max: 1, onnotice: () => {} });
await sql.unsafe(readFileSync("db/04.sql", "utf8"));
await sql.end();
console.log("applied db/04.sql");
