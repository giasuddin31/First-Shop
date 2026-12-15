import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { taka } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import type { Coupon } from "@/generated/prisma/client";
import { saveCoupon, toggleCoupon, deleteCoupon } from "@/app/actions/admin/commerce";

export const metadata = { title: "কুপন" };
const TYPE = { PERCENT: "% ছাড়", FIXED: "টাকা ছাড়", FREE_DELIVERY: "ফ্রি ডেলিভারি" };
const d = (x: Date | null) => (x ? new Date(x.getTime() + 6 * 3600e3).toISOString().slice(0, 10) : "");

function Form({ c }: { c?: Coupon }) {
  return (
    <form action={saveCoupon} className="grid gap-3 sm:grid-cols-4">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div><label className="label">কোড</label><input name="code" defaultValue={c?.code} required placeholder="EID20" className="input uppercase" /></div>
      <div><label className="label">ধরন</label><select name="type" defaultValue={c?.type || "PERCENT"} className="input">{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label className="label">পরিমাণ (% বা ৳)</label><input name="value" type="number" min={0} defaultValue={c?.value ?? 10} className="input" /></div>
      <div><label className="label">ন্যূনতম অর্ডার (৳)</label><input name="minOrder" type="number" min={0} defaultValue={c?.minOrder ?? 0} className="input" /></div>
      <div><label className="label">শুরু</label><input name="startsAt" type="date" defaultValue={d(c?.startsAt ?? null)} className="input" /></div>
      <div><label className="label">শেষ</label><input name="endsAt" type="date" defaultValue={d(c?.endsAt ?? null)} className="input" /></div>
      <div><label className="label">সর্বোচ্চ ব্যবহার (খালি = সীমাহীন)</label><input name="maxUses" type="number" min={0} defaultValue={c?.maxUses ?? ""} className="input" /></div>
      <label className="mt-6 flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} /> চালু</label>
      <div className="sm:col-span-4"><SubmitButton className="btn-primary text-sm">{c ? "আপডেট" : "কুপন তৈরি করুন"}</SubmitButton></div>
    </form>
  );
}

export default async function Coupons({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("coupons.edit");
  const sp = await searchParams;
  const list = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="max-w-5xl">
      <PageHeader title="কুপন / অফার" />
      <Flash sp={sp} />
      <div className="card mb-6 p-5"><h2 className="mb-3 font-semibold">নতুন কুপন</h2><Form /></div>
      <div className="space-y-2">
        {list.map((c) => (
          <details key={c.id} className="card p-4">
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm">
              <span className="font-mono text-base font-bold">{c.code}</span>
              <span>{c.type === "FREE_DELIVERY" ? TYPE[c.type] : c.type === "PERCENT" ? `${c.value}% ছাড়` : `${taka(c.value)} ছাড়`}</span>
              {c.minOrder > 0 && <span className="text-gray-500">ন্যূনতম {taka(c.minOrder)}</span>}
              <span className="text-gray-500">ব্যবহার: {c.usedCount}{c.maxUses != null ? `/${c.maxUses}` : ""}</span>
              <span className={c.active ? "text-green-700" : "text-gray-400"}>{c.active ? "চালু" : "বন্ধ"}</span>
            </summary>
            <div className="mt-4 border-t pt-4"><Form c={c} /></div>
            <div className="mt-3 flex gap-2">
              <form action={toggleCoupon}><input type="hidden" name="id" value={c.id} /><SubmitButton className="btn-outline py-1 text-xs">{c.active ? "বন্ধ করুন" : "চালু করুন"}</SubmitButton></form>
              <form action={deleteCoupon}><input type="hidden" name="id" value={c.id} /><ConfirmSubmit className="btn-outline py-1 text-xs text-red-600">ডিলিট</ConfirmSubmit></form>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
