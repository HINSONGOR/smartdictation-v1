// SmartStudy — sends the homework reminder notification (Web Push).
// Deployed in Supabase → Edge Functions as "quick-service" (the name the dashboard kept), with "Verify JWT" OFF
// for this function (it is called by the database scheduler, which proves itself with PUSH_CRON_SECRET).
// Secrets (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_CRON_SECRET
// (values in secrets/push-keys.txt). Called by supabase/migrations/005_homework_push.sql.
import webpush from "npm:web-push@3.6.7";

interface Push {
  endpoint: string;
  p256dh: string;
  auth: string;
  locale: string;
  count: number;
}

const APP_URL = "https://hinsongor.github.io/smartdictation-v1/";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function message(locale: string, count: number) {
  return locale === "en"
    ? { title: "📚 Homework reminder", body: `${count} homework item(s) still to do. Tap to open the list.` }
    : { title: "📚 功課提示", body: `仲有 ${count} 項功課未做，撳入去睇清單。` };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const secret = Deno.env.get("PUSH_CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) return json({ error: "auth" }, 401);

  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!publicKey || !privateKey) return json({ error: "notSetUp" }, 500);
  webpush.setVapidDetails(APP_URL, publicKey, privateKey);

  let pushes: Push[] = [];
  try {
    pushes = ((await req.json()) as { pushes?: Push[] }).pushes ?? [];
  } catch {
    return json({ error: "badRequest" }, 400);
  }

  const results = await Promise.allSettled(
    pushes.map((p) =>
      webpush.sendNotification(
        { endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } },
        JSON.stringify({ ...message(p.locale, p.count), url: "dashboard" }),
        { TTL: 4 * 3600, urgency: "high" },
      ),
    ),
  );
  const failed = results.flatMap((r, i) =>
    r.status === "rejected" ? [{ endpoint: pushes[i].endpoint.slice(0, 60), status: (r.reason as { statusCode?: number })?.statusCode ?? 0 }] : [],
  );
  if (failed.length) console.error("push failed", JSON.stringify(failed));
  console.log("push sent", pushes.length - failed.length, "of", pushes.length);
  return json({ sent: pushes.length - failed.length, failed: failed.length });
});
