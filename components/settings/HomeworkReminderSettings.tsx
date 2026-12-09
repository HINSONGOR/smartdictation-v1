"use client";

import { useState } from "react";
import { useApp } from "@/components/layout/AppProvider";
import { previewTone } from "@/components/planner/reminderSound";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { cleanReminder } from "@/lib/settings/SettingsService";
import { REMINDER_TONES, type HomeworkReminder, type ReminderTone } from "@/types";

/** Settings: homework reminder on this device (time + tone). */
export function HomeworkReminderSettings() {
  const { t, services, settings, refresh } = useApp();
  const [reminder, setReminder] = useState<HomeworkReminder>(cleanReminder(settings.homeworkReminder));

  async function save(patch: Partial<HomeworkReminder>) {
    const next = { ...reminder, ...patch };
    setReminder(next);
    await services.settings.setHomeworkReminder(next);
    await refresh();
  }

  return (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-foreground">
        <input
          type="checkbox"
          checked={reminder.enabled}
          onChange={(e) => void save({ enabled: e.target.checked })}
          className="size-5 accent-[var(--sd-primary)]"
        />
        {t("reminder.enable")}
      </label>
      {reminder.enabled && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="reminder-time" className="mb-1 block text-xs text-muted">
              {t("reminder.time")}
            </label>
            <TextInput id="reminder-time" type="time" value={reminder.time} onChange={(e) => e.target.value && void save({ time: e.target.value })} />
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
      )}
      <p className="text-xs text-muted">{t("reminder.help")}</p>
    </div>
  );
}
