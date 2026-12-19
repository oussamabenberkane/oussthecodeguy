import "server-only";

// Shared guard for /api/admin/* mutation routes: signed-in cookie + a database.

import { isCmsAdmin } from "./cms-auth";
import { database } from "./database";

type Db = NonNullable<ReturnType<typeof database>>;

export async function guard(): Promise<{ db: Db; res?: undefined } | { res: Response; db?: undefined }> {
  if (!(await isCmsAdmin())) {
    return { res: Response.json({ error: "Not signed in." }, { status: 401 }) };
  }
  const db = database();
  if (!db) {
    return { res: Response.json({ error: "Database is not configured." }, { status: 503 }) };
  }
  return { db };
}

export async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const text = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

export const slug = (v: string): string =>
  v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
