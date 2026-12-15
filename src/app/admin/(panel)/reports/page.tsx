import Link from "next/link";
import { BadgePercent, Download, Package, TrendingUp, Truck, Wallet } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { bnNum, taka } from "@/lib/format";
import { datePresets, salesReport, SALES_STATUS } from "@/lib/sales-report";
import { PageHeader } from "@/components/admin/Flash";

export const metadata = { title: "বিক্রির রিপোর্ট" };

export default async function SalesReport({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("dashboard.view");
  const sp = await searchParams;
  const r = await salesReport(sp);
  const t = r.totals;
  const keep = new URLSearchParams({ from: r.from, to: r.to, status: r.status, ...(sp.cat ? { cat: sp.cat } : {}), ...(sp.q ? { q: sp.q } : {}), ...(sp.sort ? { sort: sp.sort } : {}) }).toString();

  const presets = datePresets();
  const link = (from: string, to: string) => `/admin/reports?${new URLSearchParams({ ...sp, from, to }).toString()}`;

  const card = (icon: React.ReactNode, label: string, value: string, sub?: React.ReactNode, tone = "") => (
    <div className={`card p-4 ${tone}`}>
      <div className="flex items-center gap-2 text-xs text-gray-500">{icon}{label}</div>
      <b className="mt-1 block text-2xl">{value}</b>
      {sub && <div className="mt-0.5 text-xs text-gray-500">{sub}</div>}
    </div>
  );
  const dim = (n: number) => (n ? taka(n) : <span className="text-gray-300">—</span>);

  return (
    <div>
      <PageHeader title="বিক্রির রিপোর্ট">
        <a href={`/api/admin/export/sales?${keep}`} className="btn-outline text-sm"><Download size={15} /> Excel/CSV</a>
      </PageHeader>

      <form className="card mb-3 space-y-3 p-3">
        <div className="flex flex-wrap gap-2 text-sm">
          {presets.map(([label, f, to]) => (
            <Link key={label} href={link(f, to)} className={`rounded-full px-3 py-1 ${r.from === f && r.to === to ? "bg-brand text-white" : "bg-gray-100 hover:bg-gray-200"}`}>{label}</Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" name="from" defaultValue={r.from} className="input w-auto" aria-label="শুরুর তারিখ" />
          <span className="text-sm">থেকে</span>
          <input type="date" name="to" defaultValue={r.to} className="input w-auto" aria-label="শেষ তারিখ" />
          <select name="status" defaultValue={r.status} className="input w-auto">{Object.entries(SALES_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select name="cat" defaultValue={sp.cat || ""} className="input w-auto">
            <option value="">সব ক্যাটাগরি</option>
            {r.catOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input name="q" defaultValue={sp.q} placeholder="প্রোডাক্টের নাম" className="input max-w-48" />
          <select name="sort" defaultValue={sp.sort || "net"} className="input w-auto">
            <option value="net">বেশি টাকার বিক্রি আগে</option>
            <option value="units">বেশি পিস আগে</option>
            <option value="discount">বেশি ছাড় আগে</option>
            <option value="profit">বেশি লাভ আগে</option>
            <option value="name">নাম অনুযায়ী</option>
          </select>
          <button className="btn-primary text-sm">দেখুন</button>
        </div>
      </form>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {card(<Wallet size={15} className="text-brand" />, r.filtered ? "এই প্রোডাক্টগুলোর বিক্রি" : "মোট বিক্রি (প্রোডাক্ট)", taka(t.net), <>ছাড়ের আগে MRP-তে {taka(t.mrpValue)}</>, "ring-1 ring-brand/30")}
        {card(<BadgePercent size={15} className="text-accent" />, "মোট ছাড় দেওয়া হয়েছে", taka(t.discount), <>MRP ছাড় {taka(t.mrpDiscount)} · অফার {taka(t.offerDiscount)} · কুপন {taka(t.couponDiscount)}</>)}
        {card(<Package size={15} className="text-brand" />, "বিক্রি হওয়া পিস", bnNum(t.units), r.filtered ? `${bnNum(r.rows.length)}টি প্রোডাক্ট` : `${bnNum(t.orders)}টি অর্ডারে · ${bnNum(r.rows.length)}টি প্রোডাক্ট`)}
        {r.filtered
          ? card(<Truck size={15} className="text-gray-500" />, "ডেলিভারি চার্জ", "—", "ফিল্টারে প্রযোজ্য নয়")
          : card(<Truck size={15} className="text-gray-500" />, "ডেলিভারি চার্জ", taka(t.delivery), <>অর্ডারের মোট (ডেলিভারিসহ) {taka(t.grand)}</>)}
        {card(<TrendingUp size={15} className="text-green-700" />, "আনুমানিক লাভ", t.profit == null ? "—" : taka(t.profit), t.profit == null ? "প্রোডাক্টে কেনা দাম দিলে দেখাবে" : "যেসব প্রোডাক্টে কেনা দাম দেওয়া আছে")}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[1100px] text-sm">
          <thead className="bg-gray-50 text-right text-gray-600">
            <tr>
              <th className="p-3 text-left">প্রোডাক্ট</th><th className="text-left">ক্যাটাগরি</th><th>অর্ডার</th><th>পিস</th><th>MRP-তে দাম</th>
              <th>MRP ছাড়</th><th>অফার ছাড়</th><th>কুপন ছাড়</th><th className="text-accent">মোট ছাড়</th><th className="text-brand">বিক্রি (টাকা)</th><th className="pr-3">লাভ</th>
            </tr>
          </thead>
          <tbody className="text-right">
            {r.rows.map((p) => (
              <tr key={p.key} className="border-t border-gray-100">
                <td className="p-3 text-left">
                  <div className="flex items-center gap-3">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image} alt="" className="h-9 w-9 rounded object-cover" />
                    ) : <div className="h-9 w-9 rounded bg-gray-100" />}
                    {p.productId ? <Link href={`/admin/products/${p.productId}`} className="font-medium text-teal-800">{p.name}</Link> : <span>{p.name} <span className="text-xs text-gray-400">(ডিলিট করা)</span></span>}
                  </div>
                </td>
                <td className="text-left text-gray-600">{p.category || "—"}</td>
                <td>{bnNum(p.orders)}</td>
                <td className="font-semibold">{bnNum(p.units)}</td>
                <td className="text-gray-500">{taka(p.mrpValue)}</td>
                <td>{dim(p.mrpDiscount)}</td>
                <td>{dim(p.offerDiscount)}</td>
                <td>{dim(p.couponDiscount)}</td>
                <td className="font-semibold text-accent">{dim(p.discount)}</td>
                <td className="font-bold text-brand">{taka(p.net)}</td>
                <td className="pr-3">{p.profit == null ? <span className="text-xs text-gray-400" title="প্রোডাক্টে কেনা দাম দেওয়া নেই">কেনা দাম নেই</span> : <span className={p.profit < 0 ? "text-red-600" : "text-green-700"}>{taka(p.profit)}</span>}</td>
              </tr>
            ))}
            {!r.rows.length && <tr><td colSpan={11} className="p-8 text-center text-gray-500">এই সময়ে কোনো বিক্রি নেই</td></tr>}
          </tbody>
          {r.rows.length > 0 && (
            <tfoot className="border-t-2 border-gray-200 bg-gray-50 text-right font-bold">
              <tr>
                <td className="p-3 text-left" colSpan={2}>মোট</td><td>{r.filtered ? "" : bnNum(t.orders)}</td><td>{bnNum(t.units)}</td><td>{taka(t.mrpValue)}</td>
                <td>{taka(t.mrpDiscount)}</td><td>{taka(t.offerDiscount)}</td><td>{taka(t.couponDiscount)}</td><td className="text-accent">{taka(t.discount)}</td><td className="text-brand">{taka(t.net)}</td><td className="pr-3">{t.profit == null ? "—" : taka(t.profit)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-gray-500">
        MRP ছাড় = কাটা দাম (MRP) থেকে বিক্রয় দামের পার্থক্য। অফার ছাড় = আপসেল অফার (% ছাড়, টাকা ছাড়, Buy 2 Get 1)। কুপনের ছাড় অর্ডারের প্রোডাক্টগুলোর দামের অনুপাতে ভাগ করা।
        বিক্রি (টাকা) = সব ছাড় বাদ দিয়ে প্রোডাক্ট থেকে আসা টাকা, ডেলিভারি চার্জ ছাড়া। লাভ = বিক্রি − কেনা দাম (প্রোডাক্ট এডিট পেজে কেনা দাম দিন)।
      </p>
    </div>
  );
}
