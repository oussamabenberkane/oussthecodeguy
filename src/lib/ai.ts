import "server-only";

// Calls to the language model, through Vercel AI Gateway. It signs in with the
// deployment's own token on Vercel, or AI_GATEWAY_API_KEY elsewhere. When that
// fails, OPENAI_API_KEY and then OPENAI_API_KEY_2 are tried.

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

/** Who to ask, in order: the gateway, then each OpenAI key as a backup. */
function providers(token: string) {
  const backup = process.env.OPENAI_MODEL || "gpt-5.4-mini";
  return [
    { name: "AI Gateway", url: "https://ai-gateway.vercel.sh/v1/responses", key: token, model: modelId() },
    ...["OPENAI_API_KEY", "OPENAI_API_KEY_2"].flatMap((name) => {
      const key = process.env[name];
      return key ? [{ name, url: "https://api.openai.com/v1/responses", key, model: backup }] : [];
    }),
  ];
}

/**
 * One answer from the model. `cut` means it ran out of room before the end.
 * A key that is busy, out of credit or failing hands over to the next one.
 */
export async function askModel(
  token: string,
  request: {
    instructions: string;
    input: string | { role: "user" | "assistant"; content: string }[];
    maxTokens: number;
  },
): Promise<{ text: string; cut: boolean }> {
  let failure: unknown;
  for (const provider of providers(token)) {
    try {
      const response = await fetch(provider.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${provider.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: provider.model,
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
        throw new Error(`${provider.name} returned HTTP ${response.status}`);
      }

      const result = (await response.json()) as GatewayResponse;
      const text = (result.output ?? [])
        .filter((item) => item.type === "message")
        .flatMap((item) => item.content ?? [])
        .filter((part) => part.type === "output_text")
        .map((part) => part.text ?? "")
        .join("\n")
        .trim();
      return { text, cut: result.status === "incomplete" };
    } catch (err) {
      failure = err;
      console.warn("[ai]", err instanceof Error ? err.message : err);
    }
  }
  throw failure;
}
