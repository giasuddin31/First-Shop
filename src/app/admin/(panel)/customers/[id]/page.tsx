import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSetting } from "@/lib/settings";
import { dateTime, STATUS_COLOR, STATUS_LABEL, taka } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import Avatar from "@/components/shop/Avatar";
import { ConfirmSubmit, SubmitButton } from "@/components/admin/ui";
import { adjustPoints, deleteCustomer, setRewardStatus } from "@/app/actions/admin/customers";

export default async function CustomerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const u = await requireAdmin("customers.view");
  const [{ id }, sp, rewards] = await Promise.all([params, searchParams, getSetting("rewards")]);
  const c = await db.customer.findUnique({
    where: { id },
    include: {
      orders: { orderBy: { createdAt: "desc" }, take: 100, include: { items: { select: { name: true, quantity: true, points: true } } } },
      pointLogs: { orderBy: { createdAt: "desc" }, take: 100 },
      rewards: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!c) notFound();
  const editable = can(u.permissions, "customers.points");
  const threshold = Math.max(1, Number(rewards.threshold) || 500);
  return (
    <div className="max-w-6xl">
      <PageHeader title={`কাস্টমার: ${c.name}`}>
        <Link href="/admin/customers" className="btn-outline text-sm">← সব কাস্টমার</Link>
        <Link href={`/admin/orders?q=${c.phone}`} className="btn-outline text-sm">অর্ডারগুলো</Link>
      </PageHeader>
      <Flash sp={sp} />
      <div className="mb-4 flex items-center gap-4">
        {c.avatar ? (
          <a href={c.avatar} target="_blank" rel="noopener" title="বড় করে দেখুন"><Avatar src={c.avatar} name={c.name} size={96} className="ring-2 ring-gray-200" /></a>
        ) : (
          <Avatar name={c.name} size={96} />
        )}
        <div className="text-sm text-gray-600">{c.avatar ? "কাস্টমারের নিজের দেওয়া প্রোফাইল ছবি" : "কাস্টমার এখনো প্রোফাইল ছবি দেয়নি"}</div>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        {[["মোবাইল", c.phone], ["অর্ডার", `${c.ordersCount}টি · ${taka(c.totalSpent)}`], ["পয়েন্ট ব্যালান্স", `${c.points} (মোট পেয়েছে ${c.pointsEarned})`], ["অ্যাকাউন্ট", c.passwordHash ? "চালু (লগইন করতে পারে)" : "পাসওয়ার্ড সেট করেনি"]].map(([k, v]) => (
          <div key={k} className="card p-4"><div className="text-xs text-gray-500">{k}</div><div className="mt-1 font-semibold">{v}</div></div>
        ))}
      </div>
      <div className="mt-2 text-sm text-gray-600">{c.address}{c.district ? `, ${c.district}` : ""} · প্রথম অর্ডার {dateTime(c.firstOrderAt)}</div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-2 font-semibold">অর্ডার ও পয়েন্ট</h2>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="p-3">অর্ডার</th><th>প্রোডাক্ট</th><th>স্ট্যাটাস</th><th className="text-right">টাকা</th><th className="pr-3 text-right">পয়েন্ট</th></tr></thead>
              <tbody>
                {c.orders.map((o) => (
                  <tr key={o.id} className="border-t border-gray-100 align-top">
                    <td className="p-3"><Link href={`/admin/orders/${o.id}`} className="font-medium text-teal-700">#{o.number}</Link><div className="text-xs text-gray-500">{dateTime(o.createdAt)}</div></td>
                    <td className="py-3 text-xs">{o.items.map((i, k) => <div key={k}>{i.name} × {i.quantity}{i.points ? ` (+${i.points})` : ""}</div>)}</td>
                    <td className="py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span></td>
                    <td className="py-3 text-right">{taka(o.total)}</td>
                    <td className="py-3 pr-3 text-right">{o.points ? <span className={o.pointsCredited ? "font-semibold text-green-700" : "text-gray-400"} title={o.pointsCredited ? "যোগ হয়েছে" : "ডেলিভারি হলে যোগ হবে"}>+{o.points}{o.pointsCredited ? " ✓" : ""}</span> : "—"}</td>
                  </tr>
                ))}
                {!c.orders.length && <tr><td colSpan={5} className="p-6 text-center text-gray-500">অর্ডার নেই</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-gray-500">পয়েন্ট যোগ হয় অর্ডার &quot;ডেলিভারড&quot; হলে; পরে ক্যান্সেল/রিটার্ন করলে কেটে যায়। {threshold} পয়েন্ট হলেই নিজে থেকে &quot;{rewards.giftName}&quot; তৈরি হয়।</p>
        </section>

        <aside className="space-y-4">
          <section className="card p-4">
            <h2 className="mb-2 font-semibold">গিফট</h2>
            {c.rewards.length ? (
              <ul className="space-y-2 text-sm">
                {c.rewards.map((r) => (
                  <li key={r.id} className="rounded-lg border border-gray-100 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span>🎁 {r.name} <span className="text-xs text-gray-500">({r.points} পয়েন্ট · {dateTime(r.createdAt)})</span></span>
                      <span className={`rounded-full px-2 text-xs ${r.status === "GIVEN" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{r.status === "GIVEN" ? "দেওয়া হয়েছে" : "দেওয়া বাকি"}</span>
                    </div>
                    {editable && (
                      <form action={setRewardStatus} className="mt-2 flex gap-2">
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="given" value={r.status === "GIVEN" ? "0" : "1"} />
                        <SubmitButton className={r.status === "GIVEN" ? "btn-outline py-1 text-xs" : "btn-primary py-1 text-xs"}>{r.status === "GIVEN" ? "বাকি হিসেবে চিহ্নিত" : "দেওয়া হয়েছে ✓"}</SubmitButton>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-gray-500">এখনো কোনো গিফট হয়নি ({c.points}/{threshold})।</p>}
          </section>
          {editable && (
            <section className="card p-4">
              <h2 className="mb-2 font-semibold">পয়েন্ট যোগ/বিয়োগ</h2>
              <form action={adjustPoints} className="space-y-2">
                <input type="hidden" name="id" value={c.id} />
                <input name="delta" type="number" required placeholder="যেমন 50 বা -20" className="input" />
                <input name="reason" maxLength={120} placeholder="কারণ (যেমন ফোনে অর্ডার বোনাস)" className="input" />
                <SubmitButton className="btn-primary w-full text-sm">সেভ</SubmitButton>
              </form>
            </section>
          )}
          <section className="card p-4">
            <h2 className="mb-2 font-semibold">পয়েন্টের হিসাব</h2>
            <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
              {c.pointLogs.map((l) => (
                <li key={l.id} className="flex justify-between gap-2">
                  <span className="min-w-0">{l.reason}<span className="block text-xs text-gray-400">{dateTime(l.createdAt)}</span></span>
                  <span className={`shrink-0 font-semibold ${l.delta >= 0 ? "text-green-700" : "text-red-600"}`}>{l.delta > 0 ? "+" : ""}{l.delta}</span>
                </li>
              ))}
              {!c.pointLogs.length && <li className="text-gray-500">কিছু নেই</li>}
            </ul>
          </section>
          {can(u.permissions, "customers.delete") && (
            <section className="card p-4">
              <h2 className="mb-2 font-semibold">অ্যাকাউন্ট মুছে ফেলা</h2>
              <p className="mb-3 text-xs text-gray-500">কাস্টমার নিজে অনুরোধ করলে ব্যবহার করুন। নাম, ঠিকানা, ছবি, পয়েন্ট ও গিফট মুছে যাবে, আর ফেরত আসবে না। অর্ডারের টাকার হিসাব থাকবে।</p>
              <form action={deleteCustomer}><input type="hidden" name="id" value={c.id} /><ConfirmSubmit>অ্যাকাউন্ট মুছুন</ConfirmSubmit></form>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
