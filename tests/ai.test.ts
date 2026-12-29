import { afterEach, describe, expect, it, vi } from "vitest";
import { askModel, modelChain } from "@/lib/ai";

const answer = () => Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: "Hi" }] }] });
const ask = (freeBackup?: boolean) => askModel("gateway", { instructions: "", input: "hello", maxTokens: 10, freeBackup });
const models = (calls: unknown[][]) => calls.map(([, init]) => JSON.parse((init as { body: string }).body).model as string);

afterEach(() => vi.unstubAllGlobals());

describe("asking the model", () => {
  it("falls back to a free model when the usual one can't answer", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch);
    fetch.mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(answer());
    await expect(ask(true)).resolves.toMatchObject({ text: "Hi", cut: false });
    expect(models(fetch.mock.calls)).toEqual(modelChain(true));
    expect(modelChain(true)).toHaveLength(3);
    expect(modelChain(true)[2]).toMatch(/-free$/);
  });

  it("switches when a model says nothing", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ output: [] })).mockResolvedValueOnce(answer());
    vi.stubGlobal("fetch", fetch);
    await expect(ask()).resolves.toMatchObject({ text: "Hi", model: modelChain()[1] });
  });

  it("never sends private work to the free model", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    await expect(ask()).rejects.toThrow("AI Gateway returned HTTP 503");
    expect(models(fetch.mock.calls).some((model) => model.endsWith("-free"))).toBe(false);
  });
});
