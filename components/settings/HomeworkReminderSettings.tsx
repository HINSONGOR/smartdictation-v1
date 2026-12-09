"use client";

import { useState } from "react";
import { useApp } from "@/components/layout/AppProvider";
import { previewTone } from "@/components/planner/reminderSound";
import { Button } from "@/components/ui/Button";
import { cleanReminder } from "@/lib/settings/SettingsService";
import { REMINDER_TONES, type HomeworkReminder, type ReminderTone } from "@/types";

/** 16:00 … 21:30, every half hour (the cloud checks on the hour and half hour). */
const TIMES = Array.from({ length: 12 }, (_, i) => `${16 + Math.floor(i / 2)}:${i % 2 ? "30" : "00"}`);

const PUSH_ERRORS = ["needsHomeScreen", "blocked", "unsupported"] as const;

/** Settings: homework reminder on this device (time + tone + notification when the app is closed). */
export function HomeworkReminderSettings() {
  const { t, services, settings, preferredLocale, currentStudent, refresh } = useApp();
  const [reminder, setReminder] = useState<HomeworkReminder>(cleanReminder(settings.homeworkReminder));
  const [pushError, setPushError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(patch: Partial<HomeworkReminder>) {
    const next = { ...reminder, ...patch };
    setReminder(next);
    await services.settings.setHomeworkReminder(next);
    await refresh();
  }

  async function setEnabled(enabled: boolean) {
    if (!enabled && reminder.push) await services.push.disable().catch(() => undefined);
    await save(enabled ? { enabled } : { enabled, push: false });
  }

  async function setPush(on: boolean) {
    setPushError(null);
    setBusy(true);
    try {
      if (on) {
        if (!currentStudent) throw new Error("noStudent");
        await services.push.enable({ studentId: currentStudent.id, remindAt: reminder.time, locale: preferredLocale, offOn: settings.homeworkReminderOffOn ?? null });
      } else {
        await services.push.disable();
      }
      await save({ push: on });
    } catch (e) {
      const code = (e as { code?: string }).code === "cloud.signInRequired" ? "signIn" : (e as Error).message;
      setPushError((PUSH_ERRORS as readonly string[]).includes(code) || code === "signIn" || code === "noStudent" ? code : "failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-foreground">
        <input type="checkbox" checked={reminder.enabled} onChange={(e) => void setEnabled(e.target.checked)} className="size-5 accent-[var(--sd-primary)]" />
        {t("reminder.enable")}
      </label>
      {reminder.enabled && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="reminder-time" className="mb-1 block text-xs text-muted">
                {t("reminder.time")}
              </label>
              <select
                id="reminder-time"
                value={reminder.time}
                onChange={(e) => void save({ time: e.target.value })}
                className="min-h-11 w-full rounded-control border border-border bg-surface px-3 text-base text-foreground"
              >
                {(TIMES.includes(reminder.time) ? TIMES : [reminder.time, ...TIMES]).map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="reminder-tone" className="mb-1 block text-xs text-muted">
                {t("reminder.tone")}
              </label>
              <select
                id="reminder-tone"
                value={reminder.tone}
                onChange={(e) => void save({ tone: e.target.value as ReminderTone })}
                className="min-h-11 w-full rounded-control border border-border bg-surface px-3 text-base text-foreground"
              >
                {REMINDER_TONES.map((tone) => (
                  <option key={tone} value={tone}>
                    {t(`reminder.tone.${tone}`)}
                  </option>
                ))}
              </select>
            </div>
            <Button variant="secondary" className="col-span-2" onClick={() => previewTone(reminder.tone)}>
              {t("reminder.preview")}
            </Button>
          </div>

          <div className="rounded-control border border-border p-3">
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={reminder.push}
                disabled={busy}
                onChange={(e) => void setPush(e.target.checked)}
                className="size-5 accent-[var(--sd-primary)]"
              />
              {t("reminder.push")}
            </label>
            {reminder.push && !pushError && <p className="text-xs text-success">{t("reminder.push.on", { time: reminder.time })}</p>}
            {pushError && (
              <p role="alert" className="text-xs text-danger">
                {t(`reminder.push.error.${pushError}` as Parameters<typeof t>[0])}
              </p>
            )}
            <p className="mt-1 text-xs text-muted">{t("reminder.push.help")}</p>
          </div>
        </>
      )}
      <p className="text-xs text-muted">{t("reminder.help")}</p>
    </div>
  );
}
