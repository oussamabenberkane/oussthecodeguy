import "server-only";

// Keeps the owner's own activity out of the analytics. A browser that signs in
// to /admin is marked twice: a long-lived cookie stops new tracking, and its
// visitor id is saved so past rows can be hidden (nothing is deleted).

import type { NextRequest } from "next/server";
import { ADMIN_COOKIE, verifyAdminCookie } from "./admin-auth";
import type { database } from "./database";

export const OWNER_COOKIE = "ouss-owner";

type Db = NonNullable<ReturnType<typeof database>>;

export function isOwnerRequest(req: NextRequest): boolean {
  return req.cookies.has(OWNER_COOKIE) || verifyAdminCookie(req.cookies.get(ADMIN_COOKIE)?.value);
}

/** SQL condition: the visitor id in `column` is not one of the owner's browsers. */
export function notOwner(db: Db, column: string) {
  return db`not exists (select 1 from admin_settings o where o.key = 'owner:' || ${db(column)}::text)`;
}
