import { afterEach, describe, expect, it, vi } from "vitest";
import { askModel } from "@/lib/ai";

const answer = () => Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: "Hi" }] }] });
const ask = (freeBackup?: boolean) => askModel("gateway", { instructions: "", input: "hello", maxTokens: 10, freeBackup });
const models = (calls: unknown[][]) => calls.map(([, init]) => JSON.parse((init as { body: string }).body).model as string);

afterEach(() => vi.unstubAllGlobals());

describe("asking the model", () => {
  it("falls back to a free model when the usual one can't answer", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 429 })).mockResolvedValueOnce(answer());
    vi.stubGlobal("fetch", fetch);
    await expect(ask(true)).resolves.toEqual({ text: "Hi", cut: false });
    expect(models(fetch.mock.calls)[1]).toMatch(/-free$/);
  });

  it("never sends private work to the free model", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    await expect(ask()).rejects.toThrow("AI Gateway returned HTTP 503");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
