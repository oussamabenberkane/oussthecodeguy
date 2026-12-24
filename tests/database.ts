// Gives the database tests a database of their own, built from db/*.sql and
// dropped afterwards. They only run when TEST_DATABASE_URL points at a server on
// this machine, so they can never touch the live data:
//
//   docker run -d --rm --name portfolio-test-db -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:17
//   TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:55432/postgres npm test

import { readFileSync, readdirSync } from "node:fs";
import postgres from "postgres";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const server = process.env.TEST_DATABASE_URL;
  if (!server) {
    console.warn("TEST_DATABASE_URL is not set: the database tests are skipped.");
    project.provide("databaseUrl", "");
    return;
  }
  const url = new URL(server);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("TEST_DATABASE_URL must point at a database on this machine.");
  }

  const name = `portfolio_test_${process.pid}`;
  const admin = postgres(server, { max: 1, onnotice: () => {} });
  await admin.unsafe(`create database ${name}`);
  url.pathname = `/${name}`;

  const db = postgres(url.href, { max: 1, onnotice: () => {} });
  const [role] = await db`select 1 from pg_roles where rolname = 'portfolio'`;
  for (const file of readdirSync("db").sort()) {
    const sql = readFileSync(`db/${file}`, "utf8");
    await db.unsafe(role ? sql.replace("create role portfolio login;", "") : sql);
  }
  await db.end();
  project.provide("databaseUrl", url.href);

  return async () => {
    await admin.unsafe(`drop database ${name} with (force)`);
    await admin.end();
  };
}
