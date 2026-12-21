import Link from "next/link";
import { AlertTriangle, Boxes, Download, History, PackageX, Wallet } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { bnNum, taka } from "@/lib/format";
import { stockReport, STATUS_TEXT, type StockStatus } from "@/lib/stock-report";
import { getSettings } from "@/lib/settings";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";
import { SubmitButton } from "@/components/admin/ui";
import { adjustStock } from "@/app/actions/admin/products";

export const metadata = { title: "স্টক হিসাব" };

const BADGE: Record<StockStatus, string> = {
  out: "bg-red-100 text-red-700",
  low: "bg-amber-100 text-amber-800",
  ok: "bg-green-100 text-green-800",
  untracked: "bg-gray-100 text-gray-500",
};

export default async function StockPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireAdmin("products.view");
  const sp = await searchParams;
  const { rows, summary: s, catOptions } = await stockReport(sp);
  const { inventory } = await getSettings("inventory");
  const edit = can(u.permissions, "products.edit");
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && ["q", "cat", "status", "sort"].includes(k))).toString();
  const back = `/admin/stock${qs ? `?${qs}` : ""}`;

  const tile = (href: string, icon: React.ReactNode, label: string, value: string, sub?: string, tone = "") => (
    <Link href={href} className={`card flex items-start gap-3 p-4 hover:shadow-md ${tone}`}>
      <span className="mt-0.5">{icon}</span>
      <span><span className="block text-xs text-gray-500">{label}</span><b className="block text-xl">{value}</b>{sub && <span className="block text-xs text-gray-500">{sub}</span>}</span>
    </Link>
  );

  return (
    <div>
      <PageHeader title="স্টক হিসাব">
        <Link href="/admin/stock/history" className="btn-outline text-sm"><History size={15} /> স্টকের হিস্ট্রি</Link>
        <a href={`/api/admin/export/stock${qs ? `?${qs}` : ""}`} className="btn-outline text-sm"><Download size={15} /> Excel/CSV</a>
      </PageHeader>
      <Flash sp={sp} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tile("/admin/stock", <Boxes className="text-brand" />, "মোট স্টক", `${bnNum(s.units)} পিস`, `${bnNum(s.tracked)}টি প্রোডাক্টে হিসাব চলছে`)}
        {tile("/admin/stock?sort=value", <Wallet className="text-brand" />, "স্টকের মূল্য (বিক্রয় দামে)", taka(s.saleValue))}
        {tile("/admin/stock?sort=value", <Wallet className="text-accent" />, "স্টকের মূল্য (কেনা দামে)", taka(s.costValue), s.noCost ? `${bnNum(s.noCost)}টিতে কেনা দাম দেওয়া নেই` : undefined)}
        {tile("/admin/stock?status=low", <AlertTriangle className="text-amber-600" />, "স্টক কম", `${bnNum(s.low)}টি`, "শীঘ্রই মাল আনতে হবে", s.low ? "ring-1 ring-amber-300" : "")}
        {tile("/admin/stock?status=out", <PackageX className="text-red-600" />, "স্টক শেষ", `${bnNum(s.out)}টি`, "সাইটে অর্ডার বন্ধ", s.out ? "ring-1 ring-red-300" : "")}
      </div>

      <form className="card mb-3 flex flex-wrap gap-2 p-3">
        <input name="q" defaultValue={sp.q} placeholder="প্রোডাক্টের নাম বা SKU" className="input max-w-xs" />
        <select name="cat" defaultValue={sp.cat || ""} className="input w-auto">
          <option value="">সব ক্যাটাগরি</option>
          {catOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="none">ক্যাটাগরি ছাড়া</option>
        </select>
        <select name="status" defaultValue={sp.status || ""} className="input w-auto">
          <option value="">সব অবস্থা</option>
          <option value="attention">কম + শেষ</option>
          <option value="low">স্টক কম</option>
          <option value="out">স্টক শেষ</option>
          <option value="ok">ঠিক আছে</option>
          <option value="untracked">হিসাব রাখা হয় না</option>
        </select>
        <select name="sort" defaultValue={sp.sort || "urgent"} className="input w-auto">
          <option value="urgent">জরুরি আগে (শেষ/কম)</option>
          <option value="stock_asc">স্টক কম থেকে বেশি</option>
          <option value="stock_desc">স্টক বেশি থেকে কম</option>
          <option value="sold">বেশি বিক্রি আগে</option>
          <option value="value">স্টকের মূল্য বেশি আগে</option>
          <option value="name">নাম অনুযায়ী</option>
        </select>
        <button className="btn-primary text-sm">দেখুন</button>
        {qs && <Link href="/admin/stock" className="self-center text-sm text-gray-500 underline">ফিল্টার মুছুন</Link>}
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[1080px] text-sm">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th className="p-3">প্রোডাক্ট</th><th>ক্যাটাগরি</th><th className="text-right">স্টক</th><th>অবস্থা</th>
              <th className="text-right" title="বাতিল/রিটার্ন বাদে">৩০ দিনে বিক্রি</th><th className="text-right">কতদিন চলবে</th>
              <th className="text-right">দাম</th><th className="text-right">স্টকের মূল্য</th>{edit && <th className="pl-4">মাল আসা / বাদ</th>}<th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={`border-t border-gray-100 align-middle ${p.status === "out" ? "bg-red-50/50" : p.status === "low" ? "bg-amber-50/50" : ""}`}>
                <td className="p-3">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                    {p.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0].url} alt="" className="h-10 w-10 rounded object-cover" />
                    ) : <div className="h-10 w-10 rounded bg-gray-100" />}
                    <span>
                      <span className="block font-medium text-teal-800">{p.name}</span>
                      <span className="block text-xs text-gray-500">{[p.unit, p.sku && `SKU ${p.sku}`, !p.active && "বন্ধ"].filter(Boolean).join(" · ")}</span>
                    </span>
                  </Link>
                </td>
                <td className="text-gray-600">{p.category || "—"}</td>
                <td className={`text-right text-base font-bold ${p.status === "out" ? "text-red-600" : p.status === "low" ? "text-amber-700" : ""}`}>{p.trackStock ? bnNum(p.stock) : "—"}</td>
                <td className="pl-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${BADGE[p.status]}`}>{STATUS_TEXT[p.status]}</span>{p.status === "low" && <span className="block text-[11px] text-gray-500">সীমা {bnNum(p.low)}</span>}</td>
                <td className="text-right">{bnNum(p.sold30)}</td>
                <td className="text-right">{p.status === "out" ? <span className="font-semibold text-red-600">এখনই আনুন</span> : p.daysLeft == null ? <span className="text-gray-400">—</span> : <span className={p.daysLeft < 7 ? "font-semibold text-red-600" : ""}>{p.daysLeft > 365 ? "৩৬৫+" : bnNum(p.daysLeft)} দিন</span>}</td>
                <td className="text-right">{taka(p.price)}{p.costPrice != null && <span className="block text-[11px] text-gray-500">কেনা {taka(p.costPrice)}</span>}</td>
                <td className="text-right">{p.trackStock ? taka(p.saleValue) : "—"}</td>
                {edit && (
                  <td className="pl-4">
                    {p.trackStock && p.variantStock ? (
                      <Link href={`/admin/products/${p.id}#variant-stock`} className="text-xs text-teal-700 hover:underline">কালার/সাইজ অনুযায়ী — প্রোডাক্ট পেজে বদলান</Link>
                    ) : p.trackStock ? (
                      <form action={adjustStock} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="_back" value={back} />
                        <select name="mode" className="input w-auto px-1.5 py-1 text-xs" aria-label="ধরন">
                          <option value="in">+ মাল এসেছে</option>
                          <option value="out">− নষ্ট/বাদ</option>
                          <option value="set">= গুনে সেট</option>
                        </select>
                        <input name="qty" type="number" min={0} required placeholder="পরিমাণ" className="input w-20 py-1" aria-label="পরিমাণ" />
                        <input name="note" placeholder="নোট (ঐচ্ছিক)" maxLength={200} className="input w-32 py-1" aria-label="নোট" />
                        <SubmitButton className="btn-primary px-2.5 py-1 text-xs">সেভ</SubmitButton>
                      </form>
                    ) : <span className="text-xs text-gray-400">প্রোডাক্ট এডিটে চালু করুন</span>}
                  </td>
                )}
                <td className="pr-3"><Link href={`/admin/stock/history?product=${p.id}`} className="text-gray-500 hover:text-brand" title="এই প্রোডাক্টের স্টক হিস্ট্রি"><History size={16} /></Link></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={10} className="p-8 text-center text-gray-500">কোনো প্রোডাক্ট পাওয়া যায়নি</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-500">অর্ডার এলে স্টক নিজে থেকে কমে, ক্যান্সেল/রিটার্ন হলে ফেরত আসে। &quot;কতদিন চলবে&quot; = গত ৩০ দিনের গড় বিক্রিতে এই স্টক কতদিন যাবে। কালার/সাইজ আলাদা স্টক নয়, পুরো প্রোডাক্টের একসাথে হিসাব।</p>

      {edit && (
        <div className="mt-6 max-w-xl">
          <SettingsForm settingKey="inventory" back="/admin/stock" values={inventory} title="স্টক কম হওয়ার সীমা" description="স্টক এই সংখ্যার সমান বা কম হলে 'স্টক কম' দেখাবে। কোনো প্রোডাক্টে আলাদা সংখ্যা চাইলে সেই প্রোডাক্টের এডিট পেজে দিন।" fields={[
            { name: "lowStock", label: "ডিফল্ট সীমা (পিস)", type: "number" },
          ]} />
        </div>
      )}
    </div>
  );
}
