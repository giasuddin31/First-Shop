/* eslint-disable react-hooks/purity -- সার্ভার কম্পোনেন্ট, প্রতি রিকোয়েস্টে একবার রেন্ডার হয় */
import { RefreshCw } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSetting } from "@/lib/settings";
import { taka, dateTime } from "@/lib/format";
import { parseAccounts } from "@/lib/ads";
import { dhakaDate } from "@/lib/sales-report";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { addManualAdSpend, deleteAdSpend, saveCampaignSelection, syncAdsNow } from "@/app/actions/admin/finance";

export const metadata = { title: "অ্যাড অ্যাকাউন্ট" };

export default async function AdsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireAdmin("profit.view");
  const sp = await searchParams;
  const canManage = can(u.permissions, "ads.manage");
  const ads = await getSetting("ads");
  const since = dhakaDate(new Date(Date.now() - 29 * 864e5));
  const [rows, manual] = await Promise.all([
    db.adSpend.findMany({ where: { date: { gte: since }, source: "api" } }),
    db.adSpend.findMany({ where: { source: "manual" }, orderBy: { date: "desc" }, take: 60 }),
  ]);
  const rate = Number(ads.usdRate) || 0;
  const bdt = (r: { currency: string; spend: number }) => (r.currency === "BDT" ? r.spend : r.spend * rate);
  const excluded = new Set(ads.excludedCampaigns ?? []);
  const kw = ads.campaignKeyword.trim().toLowerCase();
  const campaigns = [...rows.reduce((m, r) => {
    const c = m.get(r.campaignId) ?? { id: r.campaignId, name: r.campaignName || r.campaignId, account: r.accountId, spend: 0, currency: r.currency, last: r.date };
    c.spend += bdt(r);
    if (r.date > c.last) c.last = r.date;
    m.set(r.campaignId, c);
    return m;
  }, new Map<string, { id: string; name: string; account: string; spend: number; currency: string; last: string }>()).values()].sort((a, b) => b.spend - a.spend);
  const counted = campaigns.filter((c) => !excluded.has(c.id) && (!kw || c.name.toLowerCase().includes(kw)));

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title="অ্যাড অ্যাকাউন্ট ও অ্যাড খরচ">
        {canManage && ads.fbAccessToken && (
          <form action={syncAdsNow} className="flex items-center gap-2">
            <select name="days" defaultValue="7" className="input w-auto py-1.5 text-sm">
              <option value="2">আজ + গতকাল</option><option value="7">গত ৭ দিন</option><option value="30">গত ৩০ দিন</option><option value="90">গত ৯০ দিন</option>
            </select>
            <SubmitButton className="btn-primary text-sm"><RefreshCw size={15} /> এখনই সিঙ্ক</SubmitButton>
          </form>
        )}
      </PageHeader>
      <Flash sp={sp} />
      <div className="card p-4 text-sm text-gray-700">
        <p>Facebook অ্যাড খরচ প্রতিদিন নিজে থেকে এসে <b>লাভ-ক্ষতি</b>-র হিসাবে বসে যায় (ডলার রেট দিয়ে টাকায়)। অটো সিঙ্কের জন্য <b>ইন্টিগ্রেশন</b> পেজের অটোমেশন লিংকটি cron-এ দিন।</p>
        <p className="mt-1 text-gray-500">শেষ সিঙ্ক: {ads.lastSync ? dateTime(ads.lastSync) : "এখনো হয়নি"} · অ্যাকাউন্ট: {parseAccounts(ads.fbAdAccounts).join(", ") || "দেওয়া নেই"}</p>
        {ads.lastError && <p className="mt-1 text-red-600">শেষ ভুল: {ads.lastError}</p>}
      </div>

      {canManage && (
        <SettingsForm settingKey="ads" back="/admin/ads" values={ads} title="Facebook অ্যাড অ্যাকাউন্ট কানেক্ট" fields={[
          { name: "fbAccessToken", label: "Access Token (ads_read)", type: "password", hint: "business.facebook.com > Business Settings > Users > System Users > Generate New Token → ads_read পারমিশন দিন। এই টোকেনের মেয়াদ শেষ হয় না।" },
          { name: "fbAdAccounts", label: "অ্যাড অ্যাকাউন্ট আইডি (এক বা একাধিক, কমা দিয়ে)", placeholder: "act_1234567890, act_9876543210", hint: "Ads Manager-এর উপরে বাম পাশে অ্যাকাউন্টের নামের নিচের সংখ্যা" },
          { name: "usdRate", label: "ডলার রেট (১ ডলার = কত টাকা)", type: "number", hint: "কার্ড/এজেন্সি থেকে যে রেটে ডলার কেনেন" },
          { name: "campaignKeyword", label: "শুধু এই শব্দ থাকা ক্যাম্পেইন ধরুন (ঐচ্ছিক)", placeholder: "যেমন: NittoSongsar", hint: "অন্য ব্যবসার অ্যাড বাদ দিতে — খালি রাখলে সব ক্যাম্পেইন (নিচে টিক দিয়েও বাছাই করা যায়)" },
        ]} />
      )}

      <div className="card p-4">
        <h2 className="mb-1 font-semibold">ক্যাম্পেইন বাছাই (গত ৩০ দিন)</h2>
        <p className="mb-3 text-xs text-gray-500">টিক দেওয়া ক্যাম্পেইনের খরচই এই ওয়েবসাইটের লাভ থেকে বাদ যাবে। অন্য ব্যবসার ক্যাম্পেইনের টিক তুলে দিন।</p>
        {campaigns.length ? (
          <form action={saveCampaignSelection}>
            <table className="w-full text-sm">
              <thead className="text-left text-gray-500"><tr><th className="py-2">ধরা হবে</th><th>ক্যাম্পেইন</th><th>অ্যাকাউন্ট</th><th className="text-right">৩০ দিনে খরচ</th></tr></thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id} className="border-t border-gray-100">
                    <td className="py-2">
                      <input type="hidden" name="all" value={c.id} />
                      <input type="checkbox" name="keep" value={c.id} defaultChecked={!excluded.has(c.id)} disabled={!canManage} />
                    </td>
                    <td>{c.name}{kw && !c.name.toLowerCase().includes(kw) && <span className="ml-1 text-xs text-amber-700">(নামে &quot;{ads.campaignKeyword}&quot; নেই — ধরা হবে না)</span>}</td>
                    <td className="text-xs text-gray-500">{c.account}</td>
                    <td className="text-right">{taka(Math.round(c.spend))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-sm">লাভে ধরা হচ্ছে: <b>{taka(Math.round(counted.reduce((s, c) => s + c.spend, 0)))}</b></span>
              {canManage && <SubmitButton>বাছাই সেভ করুন</SubmitButton>}
            </div>
          </form>
        ) : (
          <p className="text-sm text-gray-500">এখনো কোনো ক্যাম্পেইনের খরচ আসেনি। টোকেন ও অ্যাকাউন্ট দিয়ে &quot;এখনই সিঙ্ক&quot; চাপুন।</p>
        )}
      </div>

      <div className="card p-4">
        <h2 className="mb-1 font-semibold">হাতে অ্যাড খরচ লিখুন</h2>
        <p className="mb-3 text-xs text-gray-500">TikTok/Google অ্যাড, বা টোকেন ছাড়া Facebook খরচ — এখানে লিখলেও লাভের হিসাবে বসবে।</p>
        <form action={addManualAdSpend} className="grid gap-2 sm:grid-cols-6">
          <input type="date" name="date" defaultValue={dhakaDate(new Date())} className="input sm:col-span-1" required />
          <select name="platform" className="input"><option value="facebook">Facebook</option><option value="tiktok">TikTok</option><option value="google">Google</option><option value="other">অন্যান্য</option></select>
          <input type="number" step="any" name="spend" min={0} placeholder="খরচ" className="input" required />
          <select name="currency" className="input"><option value="USD">ডলার</option><option value="BDT">টাকা</option></select>
          <input name="note" placeholder="নোট" className="input" />
          <SubmitButton>যোগ করুন</SubmitButton>
        </form>
        <ul className="mt-3 divide-y text-sm">
          {manual.map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-2">
              <span className="w-24 text-gray-500">{m.date}</span>
              <span className="flex-1">{m.campaignName}</span>
              <span>{m.currency === "BDT" ? taka(m.spend) : `$${m.spend} ≈ ${taka(Math.round(m.spend * rate))}`}</span>
              <form action={deleteAdSpend}><input type="hidden" name="id" value={m.id} /><ConfirmSubmit className="text-xs text-red-600" confirmText="নিশ্চিত?">মুছুন</ConfirmSubmit></form>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
