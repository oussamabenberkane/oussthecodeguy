import "server-only";

// Calls to the language model, through Vercel AI Gateway. It signs in with the
// deployment's own token on Vercel, or AI_GATEWAY_API_KEY elsewhere.

export function gatewayToken(req: Request): string | null {
  return process.env.AI_GATEWAY_API_KEY ||
    req.headers.get("x-vercel-oidc-token") ||
    process.env.VERCEL_OIDC_TOKEN || null;
}

export function modelId(): string {
  return process.env.CHAT_MODEL || "openai/gpt-oss-120b";
}

interface GatewayResponse {
  status?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}

// A smaller gpt-oss, for when the first can't answer.
const SECOND = "openai/gpt-oss-20b";
// Costs nothing, but its provider may keep what it is sent: public questions only.
const FREE_BACKUP = "nvidia/nemotron-3.5-lightning-free";

/** The models in the order they are tried. The free one only with `freeBackup`. */
export function modelChain(freeBackup = false): string[] {
  return [...new Set([modelId(), SECOND, ...(freeBackup ? [FREE_BACKUP] : [])])];
}

interface ModelRequest {
  instructions: string;
  input: string | { role: "user" | "assistant"; content: string }[];
  maxTokens: number;
  freeBackup?: boolean;
}

const WAIT_MS = 30_000;

function callModel(token: string, model: string, request: ModelRequest, signal: AbortSignal, stream = false) {
  return fetch("https://ai-gateway.vercel.sh/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      instructions: request.instructions,
      input: request.input,
      reasoning: { effort: "low" },
      max_output_tokens: request.maxTokens,
      store: false,
      ...(stream && { stream: true }),
    }),
    signal,
  });
}

/** The payloads of a server-sent event stream, as they arrive. */
async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<{ type?: string; delta?: unknown }> {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let rest = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      const lines = (rest + (value ?? "")).split(/\r?\n/);
      rest = done ? "" : lines.pop()!;
      for (const line of lines) {
        const data = line.startsWith("data:") ? line.slice(5).trim() : "";
        if (data && data !== "[DONE]") yield JSON.parse(data);
      }
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/**
 * Like askModel, but gives each piece of the answer to `onText` as it is written.
 * The next model is tried only while nothing has been shown. When `stop` fires, what
 * was written so far is the answer.
 */
export async function streamModel(
  token: string,
  request: ModelRequest,
  onText: (piece: string) => void,
  stop: AbortSignal,
): Promise<{ text: string; model: string }> {
  let failure: unknown = new Error("Stopped");
  for (const model of modelChain(request.freeBackup)) {
    if (stop.aborted) break;
    let text = "";
    const quiet = new AbortController(); // fires when no text came for a while
    let timer = setTimeout(() => quiet.abort(), WAIT_MS);
    try {
      const response = await callModel(token, model, request, AbortSignal.any([stop, quiet.signal]), true);
      if (!response.ok || !response.body) throw new Error(`AI Gateway returned HTTP ${response.status}`);
      for await (const event of events(response.body)) {
        if (event.type === "response.failed" || event.type === "error") throw new Error("The model failed");
        if (event.type !== "response.output_text.delta" || typeof event.delta !== "string") continue;
        clearTimeout(timer);
        timer = setTimeout(() => quiet.abort(), WAIT_MS);
        text += event.delta;
        onText(event.delta);
      }
      if (!text.trim()) throw new Error("No answer");
      return { text: text.trim(), model };
    } catch (err) {
      if (stop.aborted && text.trim()) return { text: text.trim(), model };
      failure = err;
      console.warn("[ai]", model, err instanceof Error ? err.message : err);
      if (text) break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw failure;
}

/**
 * One answer from the first model of the chain that gives one. `cut` means it ran
 * out of room before the end.
 */
export async function askModel(
  token: string,
  request: ModelRequest,
): Promise<{ text: string; cut: boolean; model: string }> {
  let failure: unknown;
  for (const model of modelChain(request.freeBackup)) {
    try {
      const response = await callModel(token, model, request, AbortSignal.timeout(WAIT_MS));

      if (!response.ok) {
        // Avoid logging the provider response: it can include account details.
        throw new Error(`AI Gateway returned HTTP ${response.status}`);
      }

      const result = (await response.json()) as GatewayResponse;
      const text = (result.output ?? [])
        .filter((item) => item.type === "message")
        .flatMap((item) => item.content ?? [])
        .filter((part) => part.type === "output_text")
        .map((part) => part.text ?? "")
        .join("\n")
        .trim();
      if (!text) throw new Error("No answer");
      return { text, cut: result.status === "incomplete", model };
    } catch (err) {
      failure = err;
      console.warn("[ai]", model, err instanceof Error ? err.message : err);
    }
  }
  throw failure;
}
