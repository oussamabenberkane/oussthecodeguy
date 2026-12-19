// Applies db/03.sql (cms_media_files). Idempotent.
//   node --env-file=.env.local scripts/apply-media-migration.mjs
import { readFileSync } from "node:fs";
import postgres from "postgres";
const target = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!target) throw new Error("Missing DATABASE_URL");
const sql = postgres(target, { max: 1, onnotice: () => {} });
await sql.unsafe(readFileSync("db/03.sql", "utf8"));
await sql.end();
console.log("applied db/03.sql");
