// Starts the production build and reads the pages a visitor would. Run
// `npm run build` first, then `TEST_BUILD=1 npm test`.

import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ADMIN_COOKIE, sessionToken } from "@/lib/admin-auth";
import { hasDatabase } from "./helpers";

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

describe.skipIf(!hasDatabase || !process.env.TEST_BUILD)("the built site", () => {
  let server: ChildProcess;
  let origin = "";
  let paths: string[] = [];

  beforeAll(async () => {
    vi.unstubAllGlobals(); // these requests only go to the server started here
    const port = await freePort();
    origin = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", `${port}`], {
      env: { ...process.env, NODE_ENV: "production", RESEND_API_KEY: "", GMAIL_USER: "", SITE_ORIGIN: origin },
      stdio: "ignore",
    });
    await vi.waitFor(() => fetch(`${origin}/robots.txt`), { timeout: 30_000, interval: 250 });
    const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text();
    paths = [...sitemap.matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname);
  }, 40_000);
  afterAll(() => void server?.kill());

  const readAll = async () => {
    expect(paths.length).toBeGreaterThan(30);
    await Promise.all(
      paths.map(async (path) => {
        const res = await fetch(origin + path);
        expect(res.status, path).toBe(200);
        const lang = /^\/(fr|ar)(\/|$)/.exec(path)?.[1] ?? "en";
        expect(await res.text(), path).toContain(`<html lang="${lang}"`);
      }),
    );
    for (const path of ["/nope", "/projects/nope", "/fr/projects/nope", "/ar/projects/nope"]) {
      const res = await fetch(origin + path);
      expect(res.status, path).toBe(404);
      expect(await res.text(), path).toContain("Page not found");
    }
  };

  it("serves every page in its own language", readAll, 30_000);

  it("sends the old section pages to their section", async () => {
    for (const [path, to] of [["/skills", "/#skills"], ["/fr/journey", "/fr#journey"], ["/ar/about", "/ar#about"]]) {
      const res = await fetch(origin + path, { redirect: "manual" });
      expect(res.status, path).toBe(308);
      expect(res.headers.get("location"), path).toBe(to);
    }
  });

  it("still does after the admin refreshes the site", async () => {
    // Publishing content and changing the deletion setting both purge every page.
    const res = await fetch(`${origin}/api/admin/retention`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        origin,
        cookie: `${ADMIN_COOKIE}=${sessionToken()}`,
      },
      body: JSON.stringify({ on: false }),
    });
    expect(res.status).toBe(200);
    await readAll();
    await readAll(); // once rebuilding them, once from the new copies
  }, 30_000);

  it("keeps the admin closed to strangers", async () => {
    for (const path of ["/admin/analytics", "/admin/messages", "/admin/content", "/admin/outreach", "/admin/fitness"]) {
      const res = await fetch(origin + path, { redirect: "manual" });
      expect(res.status, path).toBe(307);
    }
    expect(await (await fetch(`${origin}/admin`)).text()).toContain("What the hell are you doing here?");
  });
});
