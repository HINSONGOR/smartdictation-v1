import type { SettingsRepository } from "@/lib/data";
import { isThemeName } from "@/lib/theme";
import {
  DEFAULT_HOMEWORK_REMINDER,
  DEFAULT_SETTINGS,
  LOCALES,
  REMINDER_TONES,
  type AppSettings,
  type HomeworkReminder,
  type Locale,
  type ThemeName,
} from "@/types";

/** A reminder with every field valid (unknown values fall back to the defaults). */
export function cleanReminder(raw: Partial<HomeworkReminder> | undefined): HomeworkReminder {
  const d = DEFAULT_HOMEWORK_REMINDER;
  // On the hour or half hour (the cloud checks at :00 and :30); other minutes round down.
  const valid = typeof raw?.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time);
  const time = valid ? `${raw!.time!.slice(0, 2)}:${Number(raw!.time!.slice(3)) < 30 ? "00" : "30"}` : d.time;
  const tone = (REMINDER_TONES as readonly string[]).includes(raw?.tone ?? "") ? raw!.tone! : d.tone;
  return { enabled: raw?.enabled === true, time, tone, push: raw?.push === true };
}

/** Stored data may be old or hand-edited — fall back to defaults for unknown values. */
function sanitize(settings: AppSettings): AppSettings {
  return {
    ...settings,
    locale: (LOCALES as readonly string[]).includes(settings.locale) ? settings.locale : DEFAULT_SETTINGS.locale,
    theme: isThemeName(settings.theme) ? settings.theme : DEFAULT_SETTINGS.theme,
    ...(settings.homeworkReminder ? { homeworkReminder: cleanReminder(settings.homeworkReminder) } : {}),
  };
}

export class SettingsService {
  constructor(private readonly settings: SettingsRepository) {}

  async get(): Promise<AppSettings> {
    return sanitize(await this.settings.get());
  }

  async setLocale(locale: Locale): Promise<AppSettings> {
    return this.update({ locale });
  }

  async setTheme(theme: ThemeName): Promise<AppSettings> {
    return this.update({ theme });
  }

  async setHomeworkReminder(reminder: HomeworkReminder): Promise<AppSettings> {
    return this.update({ homeworkReminder: cleanReminder(reminder) });
  }

  /** "No more reminders today" on this device. */
  async turnOffReminderFor(day: string): Promise<AppSettings> {
    return this.update({ homeworkReminderOffOn: day });
  }

  private async update(patch: Partial<AppSettings>): Promise<AppSettings> {
    const next = sanitize({ ...(await this.get()), ...patch });
    await this.settings.save(next);
    return next;
  }
}
