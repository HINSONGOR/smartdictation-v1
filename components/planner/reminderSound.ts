import type { ReminderTone } from "@/types";

/**
 * Reminder tones played with Web Audio (no sound files).
 * Browsers only allow sound after the person has touched the page once, so the first tap
 * anywhere unlocks audio (see unlockAudio).
 */

/** [frequency Hz, start s, length s] */
type Note = [number, number, number];

const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880, C6 = 1046.5;

const TONES: Record<ReminderTone, { notes: Note[]; wave: OscillatorType; loop: number }> = {
  // Three rising chimes.
  chime: { notes: [[E5, 0, 0.5], [G5, 0.35, 0.5], [C6, 0.7, 0.9]], wave: "sine", loop: 2.5 },
  // Ding-dong school bell.
  bell: { notes: [[A5, 0, 0.7], [F5, 0.55, 0.9], [A5, 1.3, 0.7], [F5, 1.85, 0.9]], wave: "triangle", loop: 3.5 },
  // Short tune (a simple ascending / descending phrase).
  melody: {
    notes: [[C5, 0, 0.3], [E5, 0.3, 0.3], [G5, 0.6, 0.3], [C6, 0.9, 0.5], [A5, 1.5, 0.3], [F5, 1.8, 0.3], [D5, 2.1, 0.3], [G5, 2.4, 0.6]],
    wave: "triangle",
    loop: 4,
  },
};

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  context ??= new Ctx();
  return context;
}

/** Call from a tap / click so later reminders are allowed to make sound. */
export function unlockAudio(): void {
  const ctx = audio();
  if (ctx?.state === "suspended") void ctx.resume();
}

/** Whether sound can play now (false until the page has been touched once). */
export const audioReady = () => audio()?.state === "running";

function playOnce(ctx: AudioContext, tone: ReminderTone) {
  const { notes, wave } = TONES[tone];
  const now = ctx.currentTime + 0.05;
  for (const [freq, start, length] of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    // Soft attack, gentle fade: a bell-like note rather than a beep.
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(0.35, now + start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + length + 0.05);
  }
}

/** Play the tone once (preview in Settings). */
export function previewTone(tone: ReminderTone): void {
  unlockAudio();
  const ctx = audio();
  if (ctx) playOnce(ctx, tone);
}

/** Play the tone over and over until the returned stop() is called. */
export function loopTone(tone: ReminderTone): () => void {
  const ctx = audio();
  if (!ctx) return () => undefined;
  unlockAudio();
  playOnce(ctx, tone);
  const timer = window.setInterval(() => playOnce(ctx, tone), TONES[tone].loop * 1000);
  return () => window.clearInterval(timer);
}
