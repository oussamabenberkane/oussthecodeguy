// The questions offered under an answer. Picked here from its subject, without asking
// the model, and only ones the profile can answer.

import type { MediaMap } from "./chat-media";
import type { Ui } from "./translations";

type Topic = keyof Ui["chat"]["next"];

// What a question is about: the first that fits. `then` is what people ask next.
const TOPICS: { id: Topic; about: RegExp; then: Topic[] }[] = [
  { id: "thesis", about: /thesis|m[ée]moire|مذكر/i, then: ["ai", "studies", "jobs"] },
  { id: "ai", about: /\b(ai|ia|llms?)\b|intelligence|machine learning|ذكاء/i, then: ["thesis", "cloud", "stack"] },
  { id: "cloud", about: /cloud|aws|docker|devops|سحاب/i, then: ["stack", "jobs", "ai"] },
  { id: "cv", about: /\bcv\b|r[ée]sum[ée]|سيرت|السيرة/i, then: ["contact", "jobs", "studies"] },
  { id: "contact", about: /contact|e-?mail|phone|t[ée]l[ée]phone|hire|recrut|تواصل|بريد|هاتف/i, then: ["cv", "jobs", "ai"] },
  { id: "studies", about: /stud(y|ie)|degree|universit|[ée]tud|dipl[ôo]me|درس|دراس|جامع/i, then: ["thesis", "jobs", "cv"] },
  { id: "stack", about: /stack|framework|language|langage|skill|comp[ée]tenc|مهار|لغات/i, then: ["cloud", "ai", "jobs"] },
  { id: "jobs", about: /\bjobs?\b|work(ed)? (at|for)|where .*work|experience|exp[ée]rience|travaill|خبر|عملت/i, then: ["studies", "stack", "cv"] },
];
const USUAL: Topic[] = ["ai", "jobs", "stack", "studies", "cloud", "cv", "contact"];

export const fill = (text: string, title: string) => text.replace("{title}", title);

const topicOf = (question: string) => TOPICS.find(({ about }) => about.test(question));

/** Up to three questions to follow the last one, none asked before. */
export function nextQuestions(
  t: Ui["chat"],
  { asked, media = {}, job = false }: {
    asked: string[]; // the visitor's questions, oldest first
    media?: MediaMap; // what the answer shows
    job?: boolean; // the last one was a job offer
  },
): string[] {
  const done = new Set(asked.map((question) => topicOf(question)?.id));
  const then = job ? (["cv", "jobs", "ai"] as Topic[]) : (topicOf(asked.at(-1) ?? "")?.then ?? []);
  const topics = [...new Set([...then, ...USUAL])].filter((id) => !done.has(id)).map((id) => t.next[id]);
  const project = Object.values(media).find((m) => m.page);
  return [...(project ? [fill(t.project, project.title)] : []), ...topics]
    .filter((question) => !asked.includes(question))
    .slice(0, 3);
}
