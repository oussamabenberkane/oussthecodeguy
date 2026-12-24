// Where an application link can point: the home page or a project, in any language.

import { projectSlug } from "./case-studies";
import { LANGS, SITE, pathFor } from "./i18n";
import { projects } from "./portfolio";

export const LINK_PAGES = [
  { path: "/", label: "Home page" },
  ...projects.map((p) => ({ path: `/projects/${projectSlug(p.title)}`, label: p.title })),
];

export const LINK_TARGETS = LANGS.flatMap((lang) =>
  LINK_PAGES.map((page) => ({ lang, path: page.path, target: pathFor(lang, page.path) })),
);

export const applicationLink = (target: string, code: string) => `${SITE}${target}?ref=${code}`;
