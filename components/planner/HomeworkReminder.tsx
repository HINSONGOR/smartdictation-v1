"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/layout/AppProvider";
import { Button } from "@/components/ui/Button";
import { dateKey } from "@/lib/planner/plannerRules";
import { pendingHomework, reminderDue } from "@/lib/planner/reminder";
import type { StudentTask } from "@/types";
import { plannerRoutes } from "./plannerUi";
import { loopTone, unlockAudio } from "./reminderSound";

const CHECK_EVERY_MS = 30_000;
/** Same rhythm as the notification when the app is closed: again every 30 minutes. */
const SNOOZE_MS = 30 * 60_000;

/**
 * Homework reminder (this device, app open): from the set time, while today's homework isn't all
 * ticked, a tone plays and a list pops up where it can be ticked. Silent during dictation practice.
 */
export function HomeworkReminder() {
  const { t, services, settings, preferredLocale, currentStudent, refresh, dataVersion } = useApp();
  const pathname = usePathname();
  const [pending, setPending] = useState<StudentTask[] | null>(null);
  const [allDone, setAllDone] = useState(false);
  const snoozeUntil = useRef(0);
  const reminder = settings.homeworkReminder;
  const offOn = settings.homeworkReminderOffOn;
  const studentId = currentStudent?.id;
  const practising = pathname.includes("/practice");
  const open = pending !== null;

  // Notification when the app is closed: keep the cloud's copy of time / student / "no more today" current.
  useEffect(() => {
    if (!studentId || !reminder?.enabled || !reminder.push) return;
    services.push.update({ studentId, remindAt: reminder.time, locale: preferredLocale, offOn: offOn ?? null }).catch(() => undefined);
  }, [services, studentId, reminder, offOn, preferredLocale]);

  // Browsers only allow sound after a tap: any tap on the page unlocks it for later.
  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio);
    return () => window.removeEventListener("pointerdown", unlockAudio);
  }, []);

  const check = useCallback(async () => {
    if (!studentId || practising) return;
    const now = new Date();
    if (!reminderDue(reminder, now, offOn) || Date.now() < snoozeUntil.current) return;
    const today = dateKey(now);
    const left = pendingHomework(await services.planner.listTasks(studentId, today), today);
    if (left.length) {
      setPending(left);
      setAllDone(false);
    } else if (open) {
      setPending([]);
      setAllDone(true);
    }
  }, [services, studentId, practising, reminder, offOn, open]);

  useEffect(() => {
    const first = window.setTimeout(() => void check(), 0);
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [check, dataVersion]);

  // Tone while the list is open with homework left.
  const ringing = open && !allDone && Boolean(reminder?.enabled);
  useEffect(() => {
    if (!ringing || !reminder) return;
    return loopTone(reminder.tone);
  }, [ringing, reminder]);

  if (!open) return null;

  const close = () => {
    setPending(null);
    setAllDone(false);
  };

  async function tick(task: StudentTask) {
    if (!studentId) return;
    await services.planner.setDone(studentId, task.id, true);
    const left = (pending ?? []).filter((x) => x.id !== task.id);
    setPending(left);
    if (!left.length) setAllDone(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="hw-reminder-title">
      <div className="w-full max-w-md space-y-4 rounded-card border border-border bg-surface p-5 shadow-card">
        {allDone ? (
          <>
            <p id="hw-reminder-title" className="text-center text-xl font-bold text-foreground">
              {t("reminder.allDone")}
            </p>
            <Button className="w-full" onClick={close}>
              {t("reminder.close")}
            </Button>
          </>
        ) : (
          <>
            <p id="hw-reminder-title" className="text-center text-xl font-bold text-foreground">
              {t("reminder.title", { n: pending.length })}
            </p>
            <p className="text-center text-sm text-muted">{t("reminder.hint")}</p>
            <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
              {pending.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => void tick(task)}
                    className="flex min-h-12 w-full items-center gap-3 rounded-control border border-border bg-surface px-3 text-left hover:bg-primary-soft"
                  >
                    <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded border-2 border-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-foreground">{task.title}</span>
                      {task.notes && <span className="block truncate text-xs text-muted">{task.notes}</span>}
                    </span>
                    <span className="sr-only">{t("reminder.tick")}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                onClick={() => {
                  snoozeUntil.current = Date.now() + SNOOZE_MS;
                  close();
                }}
              >
                {t("reminder.snooze")}
              </Button>
              <Button
                variant="ghost"
                onClick={async () => {
                  await services.settings.turnOffReminderFor(dateKey(new Date()));
                  close();
                  await refresh();
                }}
              >
                {t("reminder.offToday")}
              </Button>
            </div>
            <Link href={plannerRoutes.home()} onClick={close} className="block text-center text-sm font-medium text-primary underline">
              {t("reminder.openList")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
