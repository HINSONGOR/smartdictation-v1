import type { DateKey, HomeworkReminder, StudentTask } from "@/types";
import { dateKey } from "./plannerRules";

/** Homework still to tick: today's, plus earlier one-off homework not done yet. */
export function pendingHomework(tasks: StudentTask[], today: DateKey): StudentTask[] {
  return tasks
    .filter((t) => t.categoryId === "homework" && !t.done && (t.date === today || (t.date < today && !t.routineId)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

/** No reminders from this time on (bedtime). Same as supabase/migrations/005_homework_push.sql. */
export const REMINDER_QUIET_FROM = "22:00";

/** Is it time to remind: switched on, past the set time today, before bedtime, and not turned off for today? */
export function reminderDue(reminder: HomeworkReminder | undefined, now: Date, offOn: string | undefined): boolean {
  if (!reminder?.enabled) return false;
  if (offOn === dateKey(now)) return false;
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return hhmm >= reminder.time && hhmm < REMINDER_QUIET_FROM;
}
