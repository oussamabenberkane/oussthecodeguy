// How the desktop sidebar was left. Read by the server (shell.tsx) and the browser
// (sidebar.tsx), so nothing here may belong to only one of them.

export const SIDE_COOKIE = "admin-side";
/** Kept to /admin, so no public page is ever sent it. */
export const SIDE_PATH = "/admin";
export const isMini = (value: string | undefined) => value === "mini";
