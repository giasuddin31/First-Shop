import "server-only";
import { db } from "./db";
import { getSetting, saveSetting } from "./settings";

// ─────────────────────────────────────────────────────────────
// Facebook অ্যাড অ্যাকাউন্ট — Marketing API থেকে প্রতিদিনের ক্যাম্পেইন খরচ এনে AdSpend টেবিলে রাখে
// টোকেন: Business Settings > System Users > Generate token (ads_read পারমিশন)
// ─────────────────────────────────────────────────────────────

const GRAPH = process.env.FB_GRAPH_URL || "https://graph.facebook.com/v26.0";

export function parseAccounts(raw: string): string[] {
  return [...new Set(raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean).map((s) => (s.startsWith("act_") ? s : `act_${s.replace(/\D/g, "")}`)).filter((s) => /^act_\d+$/.test(s)))];
}

type Insight = { campaign_id?: string; campaign_name?: string; spend?: string; date_start?: string; account_currency?: string };

/** নির্দিষ্ট তারিখের মধ্যে সব অ্যাকাউন্টের ক্যাম্পেইন-ভিত্তিক দৈনিক খরচ সিঙ্ক */
export async function syncFacebookAds(from: string, to: string): Promise<{ rows: number; accounts: number }> {
  const ads = await getSetting("ads");
  const accounts = parseAccounts(ads.fbAdAccounts);
  if (!ads.fbAccessToken || !accounts.length) throw new Error("অ্যাক্সেস টোকেন ও অ্যাড অ্যাকাউন্ট আইডি দিন");
  let rows = 0;
  try {
    for (const acc of accounts) {
      const params = new URLSearchParams({
        level: "campaign",
        time_increment: "1",
        time_range: JSON.stringify({ since: from, until: to }),
        fields: "campaign_id,campaign_name,spend,account_currency,date_start",
        limit: "500",
        access_token: ads.fbAccessToken,
      });
      let url: string | null = `${GRAPH}/${acc}/insights?${params}`;
      for (let page = 0; url && page < 20; page++) {
        const r: Response = await fetch(url, { signal: AbortSignal.timeout(20000) });
        const j = (await r.json().catch(() => ({}))) as { data?: Insight[]; paging?: { next?: string }; error?: { message?: string } };
        if (!r.ok || j.error) throw new Error(`${acc}: ${j.error?.message || `HTTP ${r.status}`}`);
        for (const d of j.data ?? []) {
          if (!d.campaign_id || !d.date_start) continue;
          const data = {
            campaignName: d.campaign_name?.slice(0, 190) ?? null,
            currency: (d.account_currency || "USD").toUpperCase(),
            spend: Number(d.spend) || 0,
            source: "api",
            platform: "facebook",
          };
          await db.adSpend.upsert({
            where: { date_accountId_campaignId: { date: d.date_start, accountId: acc, campaignId: d.campaign_id } },
            create: { date: d.date_start, accountId: acc, campaignId: d.campaign_id, ...data },
            update: data,
          });
          rows++;
        }
        url = j.paging?.next ?? null;
      }
    }
  } catch (e) {
    await saveSetting("ads", { lastError: (e as Error).message.slice(0, 300) });
    throw e;
  }
  await saveSetting("ads", { lastSync: new Date().toISOString(), lastError: "" });
  return { rows, accounts: accounts.length };
}
