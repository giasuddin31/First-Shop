import Link from "next/link";
import { Download, TrendingUp, TrendingDown, Megaphone, Truck, Package, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { taka, bnNum } from "@/lib/format";
import { profitReport } from "@/lib/profit";
import { datePresets, dhakaDate } from "@/lib/sales-report";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { addExpense, deleteExpense } from "@/app/actions/admin/finance";

export const metadata = { title: "লাভ-ক্ষতি" };

const money = (n: number) => (n < 0 ? `-${taka(-n)}` : taka(n));

export default async function ProfitPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("profit.view");
  const sp = await searchParams;
  const r = await profitReport({ from: sp.from, to: sp.to, group: sp.group });
  const t = r.totals;
  const { profit } = await getSettings("profit");
  const expenses = await db.expense.findMany({ where: { date: { gte: r.from, lte: r.to } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 200 });
  const cats = profit.expenseCategories.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
  const keep = new URLSearchParams({ from: r.from, to: r.to, group: r.group }).toString();
  const self = `/admin/profit?${keep}`;
  const link = (from: string, to: string) => `/admin/profit?${new URLSearchParams({ from, to, group: r.group })}`;

  const tile = (icon: React.ReactNode, label: string, value: number, tone = "") => (
    <div className={`card p-4 ${tone}`}>
      <div className="flex items-center gap-2 text-xs text-gray-500">{icon}{label}</div>
      <b className="mt-1 block text-xl">{money(value)}</b>
    </div>
  );
  const neg = (n: number) => (n ? <span className="text-red-600">-{taka(n)}</span> : <span className="text-gray-300">—</span>);

  return (
    <div className="space-y-4">
      <PageHeader title="লাভ-ক্ষতি (আসল প্রফিট)">
        <a href={`/api/admin/export/profit?${keep}`} className="btn-outline text-sm"><Download size={15} /> CSV ডাউনলোড</a>
        <Link href="/admin/ads" className="btn-outline text-sm"><Megaphone size={15} /> অ্যাড খরচ</Link>
      </PageHeader>
      <Flash sp={sp} />

      <form className="card space-y-3 p-3">
        <div className="flex flex-wrap gap-2 text-sm">
          {datePresets().map(([label, f, to]) => (
            <Link key={label} href={link(f, to)} className={`rounded-full px-3 py-1 ${r.from === f && r.to === to ? "bg-brand text-white" : "bg-gray-100 hover:bg-gray-200"}`}>{label}</Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" name="from" defaultValue={r.from} className="input w-auto" aria-label="শুরুর তারিখ" />
          <span className="text-sm">থেকে</span>
          <input type="date" name="to" defaultValue={r.to} className="input w-auto" aria-label="শেষ তারিখ" />
          <select name="group" defaultValue={r.group} className="input w-auto">
            <option value="day">দৈনিক</option>
            <option value="month">মাসিক</option>
          </select>
          <button className="btn-primary text-sm">দেখুন</button>
        </div>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {tile(<Receipt size={15} />, `বিক্রি (${bnNum(t.counted)}টি অর্ডার)`, t.sales, "ring-1 ring-brand/30")}
        {tile(<Package size={15} />, "পণ্যের কেনা দাম", t.productCost)}
        {tile(<Truck size={15} />, "কুরিয়ার + COD + রিটার্ন", t.courier + t.cod + t.returnLoss)}
        {tile(<Megaphone size={15} />, "অ্যাড খরচ", t.ads)}
        {tile(<Receipt size={15} />, "অন্যান্য খরচ", t.expenses)}
        {tile(t.profit >= 0 ? <TrendingUp size={15} className="text-green-700" /> : <TrendingDown size={15} className="text-red-600" />, "নিট লাভ", t.profit, t.profit >= 0 ? "bg-green-50" : "bg-red-50")}
      </div>
      {t.costMissing > 0 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {bnNum(t.costMissing)}টি অর্ডার-লাইনের প্রোডাক্টে কেনা দাম দেওয়া নেই, তাই সেগুলোর কেনা দাম ০ ধরা হয়েছে (লাভ বেশি দেখাতে পারে)। প্রোডাক্ট এডিট পেজে &quot;কেনা দাম&quot; দিন।
        </p>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="bg-gray-50 text-right text-gray-600">
            <tr>
              <th className="p-3 text-left">{r.group === "month" ? "মাস" : "তারিখ"}</th><th>অর্ডার</th><th>ক্যান্সেল/রিটার্ন</th><th>বিক্রি</th><th>কেনা দাম</th>
              <th>কুরিয়ার</th><th>COD চার্জ</th><th>রিটার্ন লস</th><th>অ্যাড খরচ</th><th>অন্যান্য</th><th className="pr-3">নিট লাভ</th>
            </tr>
          </thead>
          <tbody className="text-right">
            {[...r.rows].reverse().map((x) => (
              <tr key={x.key} className="border-t border-gray-100">
                <td className="p-3 text-left font-medium">{x.key === dhakaDate(new Date()) ? "আজ" : x.key}</td>
                <td>{bnNum(x.counted)}<span className="text-xs text-gray-400">/{bnNum(x.orders)}</span></td>
                <td className="text-gray-500">{bnNum(x.cancelled)}/{bnNum(x.returned)}</td>
                <td className="font-medium">{taka(x.sales)}</td>
                <td>{neg(x.productCost)}</td><td>{neg(x.courier)}</td><td>{neg(x.cod)}</td><td>{neg(x.returnLoss)}</td><td>{neg(x.ads)}</td><td>{neg(x.expenses)}</td>
                <td className={`pr-3 font-bold ${x.profit >= 0 ? "text-green-700" : "text-red-600"}`}>{money(x.profit)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 bg-gray-50 text-right font-semibold">
            <tr>
              <td className="p-3 text-left">মোট</td><td>{bnNum(t.counted)}</td><td>{bnNum(t.cancelled)}/{bnNum(t.returned)}</td><td>{taka(t.sales)}</td>
              <td>{neg(t.productCost)}</td><td>{neg(t.courier)}</td><td>{neg(t.cod)}</td><td>{neg(t.returnLoss)}</td><td>{neg(t.ads)}</td><td>{neg(t.expenses)}</td>
              <td className={`pr-3 ${t.profit >= 0 ? "text-green-700" : "text-red-600"}`}>{money(t.profit)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-3 font-semibold">অন্যান্য খরচ যোগ করুন</h2>
          <form action={addExpense} className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="_back" value={self} />
            <input type="date" name="date" defaultValue={dhakaDate(new Date())} className="input" required />
            <select name="category" className="input">{cats.map((c) => <option key={c}>{c}</option>)}</select>
            <input type="number" name="amount" min={1} placeholder="টাকা" className="input" required />
            <input name="note" placeholder="নোট (ঐচ্ছিক)" className="input" />
            <div className="sm:col-span-2"><SubmitButton>যোগ করুন</SubmitButton></div>
          </form>
          <ul className="mt-4 divide-y text-sm">
            {expenses.map((e) => (
              <li key={e.id} className="flex items-center gap-2 py-2">
                <span className="w-24 text-gray-500">{e.date}</span>
                <span className="flex-1">{e.category}{e.note && <span className="text-gray-500"> · {e.note}</span>}</span>
                <b>{taka(e.amount)}</b>
                <form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="_back" value={self} /><ConfirmSubmit className="text-xs text-red-600" confirmText="নিশ্চিত?">মুছুন</ConfirmSubmit></form>
              </li>
            ))}
            {!expenses.length && <li className="py-3 text-gray-500">এই সময়ে কোনো খরচ লেখা নেই</li>}
          </ul>
        </div>
        <SettingsForm settingKey="profit" back="/admin/profit" values={profit} title="হিসাবের নিয়ম" description="প্রতিটা অর্ডারে কুরিয়ার খরচ: অর্ডার পেজে আসল চার্জ লিখলে সেটা ধরা হয়, না লিখলে এখানকার আনুমানিক হিসাব।" fields={[
          { name: "basis", label: "কোন অর্ডার বিক্রি হিসেবে ধরা হবে", type: "select", options: [["valid", "ক্যান্সেল/রিটার্ন বাদে সব অর্ডার (পেন্ডিং সহ)"], ["delivered", "শুধু ডেলিভারড অর্ডার"]] },
          { name: "courierCost", label: "প্রতি পার্সেলে কুরিয়ার খরচ (টাকা)", type: "number", hint: "০ দিলে কাস্টমারের দেওয়া ডেলিভারি চার্জকেই কুরিয়ার খরচ ধরা হবে" },
          { name: "codPercent", label: "COD চার্জ (%)", type: "number" },
          { name: "returnCost", label: "রিটার্ন হলে প্রতি পার্সেলে লস (টাকা)", type: "number" },
          { name: "expenseCategories", label: "খরচের ধরন (কমা দিয়ে)" },
        ]} />
      </div>
    </div>
  );
}
