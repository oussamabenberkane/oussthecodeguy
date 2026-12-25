// The pictures and clips an Ask Ouss answer may show. The model writes
// `![description](key)` with a key from this list, and anything else is dropped,
// so an answer can never load a file from somewhere else.

import type { SiteContent } from "./site-content";

export type Media = {
  title: string;
  image: string;
  video?: string;
  start?: number; // second the clip opens on
  page?: string; // English path of the page about it
};
export type MediaMap = Record<string, Media>;

/** One picture reference at the start of a string: [whole, description, address]. */
export const MEDIA_REF = /^\s*!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)/;

/** "project:wedey", "/projects/wedey" and "wedey" all mean the same entry. */
export const mediaKey = (address: string) => address.replace(/^.*[/:]/, "").toLowerCase();

export function chatMedia({ profile, projects }: Pick<SiteContent, "profile" | "projects">): MediaMap {
  const all: MediaMap = { portrait: { title: profile.name, image: "/ouss-room.webp" } };
  for (const p of projects) {
    if (!p.poster) continue;
    all[p.slug] = {
      title: p.title,
      image: p.poster,
      video: p.video || undefined,
      start: p.videoStart,
      page: `/projects/${p.slug}`,
    };
  }
  return all;
}

/** Only the entries an answer uses, to send along with it. */
export function mediaIn(reply: string, all: MediaMap): MediaMap {
  const used: MediaMap = {};
  for (const [ref] of reply.matchAll(/!\[[^\]]*\]\([^)]*\)/g)) {
    const key = mediaKey(MEDIA_REF.exec(ref)?.[2] ?? "");
    if (Object.hasOwn(all, key)) used[key] = all[key];
  }
  return used;
}

/** Clips, pictures and tables need a wider chat than plain text. */
export const needsRoom = (reply: string, media: MediaMap = {}) =>
  Object.keys(media).length > 0 || /^\s*\|?\s*:?-{2,}:?\s*\|/m.test(reply);

/** Drops a picture reference the model had no room to finish. */
export const dropCutMedia = (reply: string) =>
  reply.replace(/!(\[[^\]\n]*(\](\([^)\n]*)?)?)?$/, (ref, open) => (open ? "" : ref)).trimEnd();
