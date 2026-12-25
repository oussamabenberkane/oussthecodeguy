// The two styles of the projects pages. Their ids are older than their names and
// stay, so a saved choice still counts. Read by the server (theme.tsx) and the
// browser (switch.tsx), so nothing here may belong to only one of them.

export const STYLES = [
  { id: "sand", name: "Warrior Within" },
  { id: "noir", name: "Max Payne" },
] as const;

export type HallStyle = (typeof STYLES)[number]["id"];

/** Kept to /admin/projects, so no other page is ever sent it. */
export const STYLE_COOKIE = "work-style";
export const STYLE_PATH = "/admin/projects";

/** The style a cookie names, or Warrior Within when there is none or it isn't ours. */
export const asStyle = (value: string | undefined): HallStyle => STYLES.find((s) => s.id === value)?.id ?? "sand";

/** Whether the desk's side panel was left folded to its tabs. Same path as the style. */
export const SIDE_COOKIE = "work-side";
