import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentCustomer } from "@/lib/customer-auth";
import { getSetting } from "@/lib/settings";
import { bnNum, dateTime, STATUS_COLOR, STATUS_LABEL, taka } from "@/lib/format";
import { customerLogout, updateCustomerProfile } from "@/app/actions/account";
import { Gift, LogOut, Star } from "lucide-react";
import Avatar from "@/components/shop/Avatar";
import AvatarForm from "@/components/shop/AvatarForm";

export const metadata = { title: "আমার অ্যাকাউন্ট", robots: { index: false } };

export default async function Account({ searchParams }: { searchParams: Promise<{ welcome?: string; saved?: string }> }) {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const [sp, rewards, orders, logs, gifts] = await Promise.all([
    searchParams,
    getSetting("rewards"),
    db.order.findMany({ where: { customerId: c.id }, orderBy: { createdAt: "desc" }, take: 50, include: { items: true } }),
    db.pointLog.findMany({ where: { customerId: c.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.customerReward.findMany({ where: { customerId: c.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const threshold = Math.max(1, Number(rewards.threshold) || 500);
  const pct = Math.min(100, Math.round((Math.max(0, c.points) / threshold) * 100));
  const pendingPoints = orders.filter((o) => !o.pointsCredited && o.points > 0 && !["CANCELLED", "RETURNED"].includes(o.status)).reduce((s, o) => s + o.points, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar src={c.avatar} name={c.name} size={56} />
          <div>
            <h1 className="text-2xl font-bold">আসসালামু আলাইকুম, {c.name}</h1>
            <p className="text-sm text-gray-600">মোবাইল: {c.phone}</p>
          </div>
        </div>
        <form action={customerLogout}><button className="btn-outline text-sm"><LogOut size={16} /> লগআউট</button></form>
      </div>
      {sp.welcome && <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">আপনার অ্যাকাউন্ট চালু হয়েছে। এখন থেকে মোবাইল নম্বর আর পাসওয়ার্ড দিয়ে লগইন করবেন।</p>}
      {sp.saved && <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">সেভ হয়েছে।</p>}

      {rewards.enabled && (
        <section className="mt-6 overflow-hidden rounded-2xl bg-brand text-white">
          <div className="grid gap-4 p-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <div>
              <div className="text-sm text-white/80">আমার পয়েন্ট</div>
              <div className="text-5xl font-bold">{bnNum(Math.max(0, c.points))}</div>
              <div className="text-xs text-white/70">মোট পেয়েছেন {bnNum(c.pointsEarned)} পয়েন্ট</div>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-sm"><span>{rewards.giftName} পর্যন্ত</span><span>{bnNum(Math.max(0, c.points))} / {bnNum(threshold)}</span></div>
              <div className="h-3 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
              <p className="mt-2 text-sm text-white/85">
                {c.points >= threshold ? "অভিনন্দন! গিফট তৈরি হচ্ছে।" : `আর ${bnNum(threshold - Math.max(0, c.points))} পয়েন্ট হলেই পাবেন একটি ${rewards.giftName} 🎁`}
                {pendingPoints > 0 && <> ডেলিভারির অপেক্ষায় আরও {bnNum(pendingPoints)} পয়েন্ট।</>}
              </p>
            </div>
          </div>
        </section>
      )}

      {gifts.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-semibold">আমার গিফট</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {gifts.map((g) => (
              <div key={g.id} className="card flex items-center gap-3 p-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/15 text-accent"><Gift size={22} /></span>
                <div className="flex-1">
                  <div className="font-semibold">{g.name}</div>
                  <div className="text-xs text-gray-500">{dateTime(g.createdAt)} · {bnNum(g.points)} পয়েন্টে</div>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${g.status === "GIVEN" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                  {g.status === "GIVEN" ? "পেয়েছেন" : "পরের ডেলিভারিতে পাবেন"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <section>
          <h2 className="mb-3 text-lg font-semibold">আমার অর্ডার ({bnNum(orders.length)})</h2>
          <div className="space-y-3">
            {orders.map((o) => (
              <div key={o.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold">অর্ডার #{o.number} <span className="text-xs font-normal text-gray-500">· {dateTime(o.createdAt)}</span></div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                </div>
                <ul className="mt-2 divide-y divide-gray-100 text-sm">
                  {o.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="min-w-0 truncate">{i.name}{i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join(" / ")})` : ""} × {bnNum(i.quantity)}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {i.points > 0 && <span className="rounded-full bg-accent/15 px-2 text-xs font-semibold text-accent">+{bnNum(i.points)} পয়েন্ট</span>}
                        {taka(i.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex flex-wrap justify-between gap-2 border-t border-gray-100 pt-2 text-sm">
                  <span className="text-gray-600">
                    {o.points > 0 && (o.pointsCredited ? `✓ ${bnNum(o.points)} পয়েন্ট যোগ হয়েছে` : ["CANCELLED", "RETURNED"].includes(o.status) ? "এই অর্ডারে পয়েন্ট নেই" : `ডেলিভারি হলে ${bnNum(o.points)} পয়েন্ট পাবেন`)}
                  </span>
                  <span className="font-semibold">মোট {taka(o.total)}</span>
                </div>
              </div>
            ))}
            {!orders.length && <p className="card p-6 text-center text-gray-500">এখনো কোনো অর্ডার নেই। <Link href="/shop" className="text-brand">শপিং করুন →</Link></p>}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="card p-4">
            <h2 className="mb-3 font-semibold">আমার তথ্য</h2>
            <div className="mb-4 border-b border-gray-100 pb-4"><AvatarForm src={c.avatar} name={c.name} /></div>
            <form action={updateCustomerProfile} className="space-y-3">
              <div><label className="label" htmlFor="p-name">নাম</label><input id="p-name" name="name" defaultValue={c.name} maxLength={100} className="input" /></div>
              <div><label className="label" htmlFor="p-addr">ঠিকানা</label><textarea id="p-addr" name="address" defaultValue={c.address || ""} rows={2} maxLength={300} className="input" /></div>
              <button className="btn-primary w-full text-sm">সেভ করুন</button>
            </form>
          </section>
          {logs.length > 0 && (
            <section className="card p-4">
              <h2 className="mb-2 flex items-center gap-1 font-semibold"><Star size={16} className="text-accent" /> পয়েন্টের হিসাব</h2>
              <ul className="space-y-1.5 text-sm">
                {logs.map((l) => (
                  <li key={l.id} className="flex justify-between gap-2">
                    <span className="min-w-0 text-gray-700">{l.reason}<span className="block text-xs text-gray-400">{dateTime(l.createdAt)}</span></span>
                    <span className={`shrink-0 font-semibold ${l.delta >= 0 ? "text-green-700" : "text-red-600"}`}>{l.delta >= 0 ? "+" : "−"}{bnNum(Math.abs(l.delta))}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
