// The admin's clock. Days are counted in this timezone, not the server's.

export const TZ = process.env.ADMIN_TZ || "Africa/Algiers";

/** Stable YYYY-MM-DD key in the admin timezone, for day-bucketing. */
export function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}
