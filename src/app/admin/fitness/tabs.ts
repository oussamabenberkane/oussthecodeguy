// The tabs of the fitness page, for the server and the browser alike.

export const TABS = {
  today: "Today",
  week: "Week",
  drills: "Drills",
  progress: "Progress",
  games: "Games",
  coach: "Coach",
} as const;
export type Tab = keyof typeof TABS;
export const isTab = (v: unknown): v is Tab => typeof v === "string" && Object.hasOwn(TABS, v);
