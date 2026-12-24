// Stand-ins for the parts of Next that only exist inside a running server.

import { afterEach, inject, vi } from "vitest";

const later: (() => unknown)[] = [];
export const jar = new Map<string, string>();

/** Runs what the route queued with after(). */
export async function settle() {
  while (later.length) await later.shift()!();
}

vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => unknown) => void later.push(task),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}));
// Nothing in a test may reach the network (ipwho.is, the AI, Gmail, Resend).
vi.stubGlobal("fetch", async () => new Response("{}", { status: 503 }));

process.env.DATABASE_URL = inject("databaseUrl");
process.env.ADMIN_PASSWORD = "test-signing-secret";
process.env.ADMIN_PORTRAIT_PIN = "24680";
for (const key of ["RESEND_API_KEY", "GMAIL_USER", "GMAIL_APP_PASSWORD"]) delete process.env[key];

afterEach(() => {
  later.length = 0;
  jar.clear();
});
