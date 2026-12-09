/**
 * Cloud store contract (data-source port). Services only see this interface;
 * V1 implementation: ./supabase/SupabaseCloudStore.ts.
 */

/** V1 record groups that are synced (device settings like theme are not). */
export const SYNC_COLLECTIONS = ["students", "lists", "mistakes", "sessions", "owner", "tasks", "planner", "prompts", "knowledge"] as const;
export type SyncCollection = (typeof SYNC_COLLECTIONS)[number];

export interface CloudUser {
  id: string;
  email: string | null;
}

/** A record as stored in the cloud. */
export interface RemoteRecord {
  collection: SyncCollection;
  id: string;
  /** null when deleted. */
  data: unknown | null;
  deleted: boolean;
  /** When a device changed it (ISO). */
  modifiedAt: string;
  /** Server write time (ISO) — used as the "changed since" cursor. */
  updatedAt: string;
}

export type OutgoingRecord = Omit<RemoteRecord, "updatedAt">;

/** Auth failures the UI explains. */
export type CloudErrorCode =
  | "cloud.invalidCredentials"
  | "cloud.emailNotConfirmed"
  | "cloud.emailTaken"
  | "cloud.weakPassword"
  | "cloud.invalidEmail"
  | "cloud.invalidUsername"
  | "cloud.signInRequired"
  | "cloud.ocrNotSetUp"
  | "cloud.ocrBusy"
  | "cloud.ocrFailed"
  | "cloud.ocrTimeout"
  | "cloud.network"
  | "cloud.notSetUp"
  | "cloud.unknown";

export interface SignUpResult {
  user: CloudUser | null;
  /** true when Supabase sent a confirmation email first. */
  needsConfirmation: boolean;
}

export interface CloudStore {
  getUser(): Promise<CloudUser | null>;
  onAuthChange(listener: (user: CloudUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<CloudUser>;
  signUp(email: string, password: string, redirectTo: string): Promise<SignUpResult>;
  signOut(): Promise<void>;
  /** Records written after `cursor` (server time), oldest first. null = everything. */
  pullSince(userId: string, cursor: string | null): Promise<RemoteRecord[]>;
  /** Upsert records; returns them as stored (with server updatedAt). */
  push(userId: string, records: OutgoingRecord[]): Promise<RemoteRecord[]>;
}

/** One device's homework notification (table push_subscriptions; the family comes from the login). */
export interface PushRegistration {
  endpoint: string;
  p256dh: string;
  auth: string;
  studentId: string;
  /** "HH:mm" */
  remindAt: string;
  timeZone: string;
  locale: string;
  /** "YYYY-MM-DD": no more notifications that day. */
  offOn: string | null;
}

/** Stores which devices get the homework notification (sent by the cloud, see supabase/migrations/005). */
export interface PushStore {
  savePush(registration: PushRegistration): Promise<void>;
  removePush(endpoint: string): Promise<void>;
}

/** What a photo is expected to contain. */
export type OcrTarget = "words" | "passage" | "events" | "qa" | "homework";

export interface OcrRequest {
  /** Base64 image data (no data: prefix). */
  image: string;
  mimeType: string;
  language: "zh" | "en";
  target: OcrTarget;
  /** "events" / "homework": today's date "YYYY-MM-DD", so dates without a year can be completed. */
  today?: string;
  /** Several pages read together (e.g. timetable + coverage sheet); `image` is then the first one. */
  images?: { image: string; mimeType: string }[];
}

/** Photo → text, run in the cloud for the logged-in family account. */
export interface OcrEngine {
  recognize(request: OcrRequest): Promise<string>;
}

/** Thrown by CloudStore implementations with a code the UI can translate. */
export class CloudError extends Error {
  constructor(readonly code: CloudErrorCode, message?: string) {
    super(message ?? code);
    this.name = "CloudError";
  }
}
