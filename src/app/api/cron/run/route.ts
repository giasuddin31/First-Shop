import crypto from "node:crypto";
import { getSetting, saveSetting } from "@/lib/settings";
import { syncShipped } from "@/lib/courier-sync";
import { syncFacebookAds } from "@/lib/ads";
import { dhakaDate } from "@/lib/sales-report";

/**
 * অটোমেশন — প্রতি ঘণ্টায় cron দিয়ে ডাকুন:
 *   curl -s "https://<ডোমেইন>/api/cron/run?key=<গোপন কী>"
 * কুরিয়ারের স্ট্যাটাস সিঙ্ক (Delivered/Return নিজে বসে) + Facebook অ্যাড খরচ (আজ ও গতকাল)
 */
async function run(req: Request) {
  const s = await getSetting("integrations");
  const key = new URL(req.url).searchParams.get("key") || req.headers.get("x-cron-key") || "";
  const want = s.cronSecret || process.env.CRON_SECRET || "";
  if (!want || want.length < 16) return Response.json({ error: "অটোমেশনের গোপন কী সেট করা নেই (অ্যাডমিন > ইন্টিগ্রেশন)" }, { status: 503 });
  const a = Buffer.from(key), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const out: Record<string, unknown> = {};
  if (s.cronCourierSync) {
    try { out.courier = await syncShipped("অটো কুরিয়ার সিঙ্ক", 200); } catch (e) { out.courier = { error: (e as Error).message }; }
  }
  if (s.cronAdSync) {
    const ads = await getSetting("ads");
    if (ads.fbAccessToken && ads.fbAdAccounts) {
      const today = dhakaDate(new Date());
      const yesterday = dhakaDate(new Date(Date.now() - 864e5));
      try { out.ads = await syncFacebookAds(yesterday, today); } catch (e) { out.ads = { error: (e as Error).message }; }
    }
  }
  await saveSetting("integrations", { lastCron: new Date().toISOString() });
  return Response.json({ ok: true, ...out });
}

export const GET = run;
export const POST = run;
