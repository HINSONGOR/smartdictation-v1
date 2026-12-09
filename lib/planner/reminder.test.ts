import { describe, expect, it } from "vitest";
import { cleanReminder } from "@/lib/settings/SettingsService";
import type { StudentTask } from "@/types";
import { pendingHomework, reminderDue } from "./reminder";

const T = "2026-12-09T00:00:00.000Z";
const task = (patch: Partial<StudentTask>): StudentTask => ({
  id: "t", studentId: "a", title: "T", categoryId: "homework", date: "2026-12-09", done: false,
  schoolYear: "2026-27", createdAt: T, updatedAt: T, ...patch,
});

describe("homework reminder", () => {
  it("counts unticked homework due by tomorrow, and late one-off homework", () => {
    const tasks = [
      task({ id: "today" }),
      task({ id: "done", done: true }),
      task({ id: "late", date: "2026-12-08" }),
      task({ id: "missed-routine", date: "2026-12-08", routineId: "r" }), // a missed day of a repeat doesn't pile up
      task({ id: "tomorrow", date: "2026-12-10" }),
      task({ id: "next-week", date: "2026-12-16" }), // on the list, but doesn't ring yet
      task({ id: "exam", categoryId: "exam" }),
    ];
    expect(pendingHomework(tasks, "2026-12-09").map((t) => t.id)).toEqual(["late", "today", "tomorrow"]);
  });

  it("rings only when on, after the set time, and not turned off for today", () => {
    const on = { enabled: true, time: "19:00", tone: "melody" as const, push: false };
    const at = (hh: number, mm: number) => new Date(2026, 11, 9, hh, mm);
    expect(reminderDue(on, at(18, 59), undefined)).toBe(false);
    expect(reminderDue(on, at(19, 0), undefined)).toBe(true);
    expect(reminderDue(on, at(21, 30), undefined)).toBe(true);
    expect(reminderDue(on, at(22, 0), undefined)).toBe(false); // quiet from 10pm
    expect(reminderDue(on, at(21, 30), "2026-12-09")).toBe(false); // turned off today
    expect(reminderDue(on, at(21, 30), "2026-12-08")).toBe(true); // yesterday's "off" doesn't count
    expect(reminderDue({ ...on, enabled: false }, at(21, 30), undefined)).toBe(false);
    expect(reminderDue(undefined, at(21, 30), undefined)).toBe(false);
  });

  it("cleans stored settings", () => {
    expect(cleanReminder({ enabled: true, time: "25:00", tone: "siren" as never })).toEqual({ enabled: true, time: "19:00", tone: "melody", push: false });
    expect(cleanReminder({ enabled: true, time: "19:45", tone: "bell", push: false }).time).toBe("19:30"); // half-hour steps
    expect(cleanReminder(undefined)).toEqual({ enabled: false, time: "19:00", tone: "melody", push: false });
    expect(cleanReminder({ enabled: true, time: "07:30", tone: "bell", push: true })).toEqual({ enabled: true, time: "07:30", tone: "bell", push: true });
  });
});
