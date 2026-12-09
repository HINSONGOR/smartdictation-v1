/**
 * Supabase project for cloud sync. These two values are public by design (they ship in every
 * browser); access is protected by login + Row Level Security (supabase/schema.sql).
 * Never put a secret / service_role key here.
 */
export const CLOUD_CONFIG = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://fuxulzawnxzrlibntehn.supabase.co",
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_f96LaJw842ueyel5_nnxWg_6vU4KBF0",
  /** Edge Function running supabase/functions/ocr (the dashboard named it "bright-task"). */
  ocrFunction: process.env.NEXT_PUBLIC_SUPABASE_OCR_FUNCTION ?? "bright-task",
  /** Public half of the Web Push (VAPID) key pair; the private half is a secret of the "homework-push" function. */
  pushPublicKey:
    process.env.NEXT_PUBLIC_PUSH_PUBLIC_KEY ?? "BPOQrXi2FUXFI9ZSqn0zf9rlVVH8Cqzx_JEsaPyDv0VW2pumL-PZiLG635CdIEFGa5ERzpqDAiaK28hOibs1ZVA",
};
