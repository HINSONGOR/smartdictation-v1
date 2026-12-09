export const LOCALES = ["zh-HK", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const BASIC_THEME_NAMES = ["default", "blue", "green", "purple", "pink", "dark"] as const;
export const CARTOON_THEME_NAMES = ["cat", "dino", "space", "ocean", "unicorn"] as const;
export const THEME_NAMES = [...BASIC_THEME_NAMES, ...CARTOON_THEME_NAMES] as const;
export type ThemeName = (typeof THEME_NAMES)[number];

export const REMINDER_TONES = ["chime", "bell", "melody"] as const;
export type ReminderTone = (typeof REMINDER_TONES)[number];

/** Homework reminder on this device: at `time`, if today's homework isn't all ticked, play a tone. */
export interface HomeworkReminder {
  enabled: boolean;
  /** "HH:mm", local time. */
  time: string;
  tone: ReminderTone;
  /** Also send a notification when the app is closed (Web Push through the cloud). */
  push: boolean;
}

export const DEFAULT_HOMEWORK_REMINDER: HomeworkReminder = { enabled: false, time: "19:00", tone: "melody", push: false };

/** Per-device app settings. */
export interface AppSettings {
  locale: Locale;
  theme: ThemeName;
  /** Currently selected student profile on this device (null = none chosen yet). */
  currentStudentId: string | null;
  /** When a backup was last exported from this device. */
  lastBackupAt?: string;
  homeworkReminder?: HomeworkReminder;
  /** Day ("YYYY-MM-DD") the reminder was turned off for ("no more today"). */
  homeworkReminderOffOn?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  locale: "zh-HK",
  theme: "default",
  currentStudentId: null,
};
