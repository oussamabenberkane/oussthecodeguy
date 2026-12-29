import { afterEach, describe, expect, it, vi } from "vitest";
import { askModel } from "@/lib/ai";

const answer = () => Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: "Hi" }] }] });
const ask = () => askModel("gateway", { instructions: "", input: "hello", maxTokens: 10 });
const sent = (calls: unknown[][]) => calls.map(([, init]) => (init as { headers: Record<string, string> }).headers.Authorization);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("asking the model", () => {
  it("moves to the next key when one is busy or out of credit", async () => {
    vi.stubEnv("OPENAI_API_KEY", "one");
    vi.stubEnv("OPENAI_API_KEY_2", "two");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new Error("timed out"))
      .mockResolvedValueOnce(answer());
    vi.stubGlobal("fetch", fetch);
    await expect(ask()).resolves.toEqual({ text: "Hi", cut: false });
    expect(sent(fetch.mock.calls)).toEqual(["Bearer gateway", "Bearer one", "Bearer two"]);
  });

  it("stops at the first that answers, and fails when none does", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY_2", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValueOnce(answer()).mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    await ask();
    await expect(ask()).rejects.toThrow("AI Gateway returned HTTP 503");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
