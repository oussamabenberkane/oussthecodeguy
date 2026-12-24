// The two styles of the projects pages. Read by the server (theme.tsx) and the
// browser (switch.tsx), so nothing here may belong to only one of them.

export const STYLES = [
  { id: "sand", name: "Sand" },
  { id: "noir", name: "Noir" },
] as const;

export type HallStyle = (typeof STYLES)[number]["id"];

/** Kept to /admin/projects, so no other page is ever sent it. */
export const STYLE_COOKIE = "work-style";
export const STYLE_PATH = "/admin/projects";

/** The style a cookie names, or Sand when there is none or it isn't ours. */
export const asStyle = (value: string | undefined): HallStyle => STYLES.find((s) => s.id === value)?.id ?? "sand";
