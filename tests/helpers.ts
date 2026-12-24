import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { inject } from "vitest";
import { database } from "@/lib/database";

export const hasDatabase = inject("databaseUrl") !== "";
export const db = () => database()!;

let n = 0;
/** A caller address no other test has used, so rate limits don't carry over. */
export const newIp = () => `10.0.${Math.floor(++n / 250)}.${n % 250}`;
export const ids = () => ({ vid: randomUUID(), sid: randomUUID() });

export function request(
  path: string,
  body: unknown,
  { ip = newIp(), method = "POST", headers = {} }: { ip?: string; method?: string; headers?: Record<string, string> } = {},
) {
  return new NextRequest(`https://example.test${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
      "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36",
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
