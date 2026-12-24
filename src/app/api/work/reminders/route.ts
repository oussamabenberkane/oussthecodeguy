// Run by Vercel Schedules (see vercel.json). On Vercel this function has no public
// address: only the scheduler can call it.

import { handleSchedule } from "@vercel/schedules";
import { runReminders } from "@/lib/reminders";

export const runtime = "nodejs";

export const POST = handleSchedule(() => runReminders());
