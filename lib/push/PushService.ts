import type { CloudSyncService } from "@/lib/cloud/CloudSyncService";
import { CloudError, type PushStore } from "@/lib/data";

/** Can this device get notifications while the app is closed? */
export type PushSupport = "ok" | "unsupported" | "needsHomeScreen" | "blocked";

export interface PushSettings {
  studentId: string;
  /** "HH:mm" (on the hour or half hour). */
  remindAt: string;
  locale: string;
  /** "YYYY-MM-DD" turned off for that day, else null. */
  offOn: string | null;
}

/** Base64url (VAPID public key) → bytes for PushManager.subscribe. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** iPhone / iPad: notifications only work once the app is added to the Home Screen and opened from there. */
export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (ios && !standalone) return "needsHomeScreen";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return "ok";
}

/**
 * Homework notification when the app is closed: this device subscribes to Web Push and tells the
 * cloud its reminder time; the cloud checks the synced homework and sends the notification.
 */
export class PushService {
  constructor(
    private readonly store: PushStore,
    private readonly cloud: CloudSyncService,
    private readonly publicKey: string,
  ) {}

  support(): PushSupport {
    return pushSupport();
  }

  /** Ask permission (call from a tap) and register this device. */
  async enable(settings: PushSettings): Promise<void> {
    if (this.cloud.getStatus().state !== "signedIn") throw new CloudError("cloud.signInRequired");
    const support = this.support();
    if (support !== "ok") throw new Error(support);
    if ((await Notification.requestPermission()) !== "granted") throw new Error("blocked");
    await this.register(settings, true);
  }

  /** Keep the cloud up to date (time / student / "no more today"); quietly does nothing when not set up. */
  async update(settings: PushSettings): Promise<void> {
    if (this.cloud.getStatus().state !== "signedIn" || this.support() !== "ok" || Notification.permission !== "granted") return;
    await this.register(settings, false);
  }

  /** Stop notifications on this device. */
  async disable(): Promise<void> {
    if (this.support() !== "ok") return;
    const registration = await navigator.serviceWorker.getRegistration();
    const sub = await registration?.pushManager.getSubscription();
    if (!sub) return;
    if (this.cloud.getStatus().state === "signedIn") await this.store.removePush(sub.endpoint);
    await sub.unsubscribe();
  }

  private async register(settings: PushSettings, create: boolean) {
    const registration = await navigator.serviceWorker.ready;
    let sub = await registration.pushManager.getSubscription();
    if (!sub && create) {
      sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(this.publicKey) });
    }
    if (!sub) return;
    const keys = sub.toJSON().keys ?? {};
    if (!keys.p256dh || !keys.auth) throw new Error("unsupported");
    await this.store.savePush({
      endpoint: sub.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      studentId: settings.studentId,
      remindAt: settings.remindAt,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Hong_Kong",
      locale: settings.locale,
      offOn: settings.offOn,
    });
  }
}
