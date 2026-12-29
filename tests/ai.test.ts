import { afterEach, describe, expect, it, vi } from "vitest";
import { askModel, modelChain, streamModel } from "@/lib/ai";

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

describe("an answer sent as it is written", () => {
  const line = (event: object) => `data: ${JSON.stringify(event)}\n\n`;
  const word = (delta: string) => line({ type: "response.output_text.delta", delta });
  /** Cuts the bytes anywhere, as a network does. */
  const sse = (text: string, open = false) => {
    const bytes = new TextEncoder().encode(text);
    return new Response(
      new ReadableStream({
        start(c) {
          for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
          if (!open) c.close();
        },
      }),
    );
  };
  const stream = (stop = new AbortController().signal, onText: (t: string) => void = () => {}) =>
    streamModel("gateway", { instructions: "", input: "hello", maxTokens: 10, freeBackup: true }, onText, stop);

  it("comes in pieces, with letters of several bytes kept whole", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sse(word("Béjaïa ") + word("مرحبا") + "data: [DONE]\n\n")));
    const pieces: string[] = [];
    await expect(stream(undefined, (t) => pieces.push(t))).resolves.toEqual({ text: "Béjaïa مرحبا", model: modelChain()[0] });
    expect(pieces).toEqual(["Béjaïa ", "مرحبا"]);
  });

  it("moves to the next model only before the first word", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const failed = line({ type: "response.failed" });
    const fetch = vi.fn().mockResolvedValueOnce(sse(failed)).mockResolvedValueOnce(sse(word("Hi")));
    vi.stubGlobal("fetch", fetch);
    await expect(stream()).resolves.toMatchObject({ text: "Hi", model: modelChain()[1] });
    fetch.mockReset().mockResolvedValue(sse(word("Hi") + failed));
    await expect(stream()).rejects.toThrow();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("keeps what was written when the visitor stops it", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const stop = new AbortController();
    // Like the real fetch, the body fails when its signal fires.
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      const body = new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode(word("Half")));
          init.signal!.addEventListener("abort", () => c.error(new Error("aborted")));
        },
      });
      return new Response(body);
    });
    vi.stubGlobal("fetch", fetch);
    await expect(stream(stop.signal, () => stop.abort())).resolves.toMatchObject({ text: "Half" });
    expect(fetch).toHaveBeenCalledOnce();
  });
});
