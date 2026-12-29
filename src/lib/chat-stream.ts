// What the chat page and /api/chat say to each other while an answer is written:
// one JSON object per line.

import type { MediaMap } from "./chat-media";
import type { ModelInUse } from "./chat-status";

export const MAX_QUESTION = 500;
export const MAX_JOB = 6000;
/** Marks a pasted job offer among the saved questions. */
export const JOB_PREFIX = "Job offer: ";

export interface ChatResult {
  reply: string;
  media: MediaMap;
  inUse: ModelInUse;
  /** Needed to rate the answer. Missing when it couldn't be saved. */
  ticket?: string;
}

export type ChatEvent =
  | { type: "start"; media: MediaMap } // everything an answer may show
  | { type: "text"; text: string }
  | ({ type: "done" } & ChatResult)
  | { type: "error" };

/** Reads the lines as they arrive. A line cut by the network waits for its end. */
export async function* readChat(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    const lines = (rest + decoder.decode(value, { stream: !done })).split("\n");
    rest = done ? "" : lines.pop()!;
    for (const line of lines) if (line.trim()) yield JSON.parse(line) as ChatEvent;
    if (done) return;
  }
}
