import "server-only";

// Calls to the language model, through Vercel AI Gateway. It signs in with the
// deployment's own token on Vercel, or AI_GATEWAY_API_KEY elsewhere.

export function gatewayToken(req: Request): string | null {
  return process.env.AI_GATEWAY_API_KEY ||
    req.headers.get("x-vercel-oidc-token") ||
    process.env.VERCEL_OIDC_TOKEN || null;
}

// The free model, for everything, as the owner chose: no paid model and no
// override. Its provider may keep what it is sent.
export function modelId(): string {
  return "nvidia/nemotron-3.5-lightning-free";
}

interface GatewayResponse {
  status?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}

/** One answer from the model. `cut` means it ran out of room before the end. */
export async function askModel(
  token: string,
  request: {
    instructions: string;
    input: string | { role: "user" | "assistant"; content: string }[];
    maxTokens: number;
  },
): Promise<{ text: string; cut: boolean }> {
  const response = await fetch("https://ai-gateway.vercel.sh/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: modelId(),
      instructions: request.instructions,
      input: request.input,
      reasoning: { effort: "low" },
      max_output_tokens: request.maxTokens,
      store: false,
    }),
    // The free model is slow on long answers, so a longer one gets longer.
    signal: AbortSignal.timeout(30_000 + request.maxTokens * 20),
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
  return { text, cut: result.status === "incomplete" };
}
