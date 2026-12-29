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

/**
 * One answer from the first model of the chain that gives one. `cut` means it ran
 * out of room before the end.
 */
export async function askModel(
  token: string,
  request: {
    instructions: string;
    input: string | { role: "user" | "assistant"; content: string }[];
    maxTokens: number;
    freeBackup?: boolean;
  },
): Promise<{ text: string; cut: boolean; model: string }> {
  let failure: unknown;
  for (const model of modelChain(request.freeBackup)) {
    try {
      const response = await fetch("https://ai-gateway.vercel.sh/v1/responses", {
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
        }),
        signal: AbortSignal.timeout(30_000),
      });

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
