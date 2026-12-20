/* eslint-disable react-hooks/purity -- সার্ভার কম্পোনেন্ট, প্রতি রিকোয়েস্টে একবার রেন্ডার হয় */
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { taka, STATUS_LABEL, STATUS_COLOR } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import RevenueChart from "@/components/admin/RevenueChart";
import { todayVsYesterday } from "@/lib/profit";

type SP = Promise<{ from?: string; to?: string; denied?: string }>;

const dhakaDate = (d: Date) => new Date(d.getTime() + 6 * 3600e3).toISOString().slice(0, 10);
const startOfDhakaDay = (s: string) => new Date(`${s}T00:00:00+06:00`);

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const u = await requireAdmin();
  const sp = await searchParams;
  if (!can(u.permissions, "dashboard.view")) {
    return (
      <div>
        <PageHeader title={`স্বাগতম, ${u.name}`} />
        <Flash sp={sp} />
        <p className="text-gray-600">বাম পাশের মেনু থেকে আপনার কাজ শুরু করুন।</p>
      </div>
    );
  }

  const today = dhakaDate(new Date());
  const to = sp.to || today;
  const from = sp.from || dhakaDate(new Date(Date.now() - 29 * 864e5));
  const gte = startOfDhakaDay(from);
  const lt = new Date(startOfDhakaDay(to).getTime() + 864e5);
  const valid = { notIn: ["CANCELLED", "RETURNED"] as ("CANCELLED" | "RETURNED")[] };

  const showProfit = can(u.permissions, "profit.view");
  const [orders, byStatus, items, pendingCount, abandoned, lowStock, holdCount, tvy] = await Promise.all([
    db.order.findMany({ where: { createdAt: { gte, lt } }, select: { total: true, status: true, createdAt: true, district: true, deliveryCharge: true } }),
    db.order.groupBy({ by: ["status"], where: { createdAt: { gte, lt } }, _count: true, _sum: { total: true } }),
    db.orderItem.groupBy({
      by: ["name"],
      where: { order: { createdAt: { gte, lt }, status: valid } },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { lineTotal: "desc" } },
      take: 15,
    }),
    db.order.count({ where: { status: "PENDING" } }),
    db.abandonedCheckout.count({ where: { recovered: false, updatedAt: { gte, lt } } }),
    db.product.findMany({ where: { active: true, trackStock: true, stock: { lte: 5 } }, select: { id: true, name: true, stock: true }, take: 10, orderBy: { stock: "asc" } }),
    db.order.count({ where: { status: "HOLD" } }),
    todayVsYesterday(),
  ]);
  const compare = [
    { label: "আজকের অর্ডার", now: tvy.today.orders, prev: tvy.yesterday.orders, money: false },
    { label: "আজকের সেল", now: tvy.today.sales, prev: tvy.yesterday.sales, money: true },
    ...(showProfit
      ? [
          { label: "আজকের অ্যাড খরচ", now: tvy.today.ads, prev: tvy.yesterday.ads, money: true, inverse: true },
          { label: "আজকের নিট লাভ", now: tvy.today.profit, prev: tvy.yesterday.profit, money: true },
        ]
      : []),
  ];

  const good = orders.filter((o) => o.status !== "CANCELLED" && o.status !== "RETURNED");
  const revenue = good.reduce((s, o) => s + o.total, 0);
  const delivered = orders.filter((o) => o.status === "DELIVERED");
  const deliveredRevenue = delivered.reduce((s, o) => s + o.total, 0);
  const aov = good.length ? Math.round(revenue / good.length) : 0;

  // দিন অনুযায়ী আয়
  const days: { date: string; revenue: number; orders: number }[] = [];
  for (let t = gte.getTime(); t < lt.getTime(); t += 864e5) days.push({ date: dhakaDate(new Date(t)), revenue: 0, orders: 0 });
  for (const o of good) {
    const d = days.find((x) => x.date === dhakaDate(o.createdAt));
    if (d) { d.revenue += o.total; d.orders++; }
  }
  const districts = Object.entries(
    good.reduce<Record<string, number>>((m, o) => ((m[o.district] = (m[o.district] || 0) + 1), m), {}),
  ).sort((a, b) => b[1] - a[1]).slice(0, 10);

  const tiles = [
    { label: "মোট অর্ডার", value: orders.length.toLocaleString() },
    { label: "মোট বিক্রি (ক্যান্সেল বাদে)", value: taka(revenue) },
    { label: "ডেলিভারড আয়", value: taka(deliveredRevenue) },
    { label: "গড় অর্ডার মূল্য", value: taka(aov) },
  ];

  return (
    <div>
      <PageHeader title="ড্যাশবোর্ড ও সেলস রিপোর্ট">
        <form className="flex flex-wrap items-center gap-2 text-sm">
          <input type="date" name="from" defaultValue={from} className="input w-auto py-1.5" />
          <span>থেকে</span>
          <input type="date" name="to" defaultValue={to} className="input w-auto py-1.5" />
          <button className="btn-primary py-1.5 text-sm">দেখুন</button>
        </form>
      </PageHeader>
      <Flash sp={sp} />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {[["আজ", today, today], ["৭ দিন", dhakaDate(new Date(Date.now() - 6 * 864e5)), today], ["৩০ দিন", dhakaDate(new Date(Date.now() - 29 * 864e5)), today], ["৯০ দিন", dhakaDate(new Date(Date.now() - 89 * 864e5)), today]].map(([l, f, t]) => (
          <Link key={l} href={`/admin?from=${f}&to=${t}`} className={`rounded-full border px-3 py-1 ${from === f && to === t ? "border-teal-700 bg-teal-700 text-white" : "bg-white"}`}>{l}</Link>
        ))}
        {holdCount > 0 && <Link href="/admin/orders?status=HOLD" className="ml-auto rounded-full bg-orange-200 px-3 py-1 font-semibold text-orange-900">{holdCount}টি ঝুঁকিপূর্ণ অর্ডার হোল্ডে — কল করে যাচাই করুন →</Link>}
        {pendingCount > 0 && <Link href="/admin/orders?status=PENDING" className="ml-auto rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">{pendingCount}টি পেন্ডিং অর্ডার কনফার্ম করা বাকি →</Link>}
      </div>

      <div className="card mb-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">আজ বনাম গতকাল</h2>
          {showProfit && <Link href="/admin/profit" className="text-sm text-teal-700">পুরো লাভ-ক্ষতির হিসাব →</Link>}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {compare.map((c) => {
            const diff = c.now - c.prev;
            const pct = c.prev ? Math.round((diff / Math.abs(c.prev)) * 100) : null;
            const good = c.inverse ? diff <= 0 : diff >= 0;
            return (
              <div key={c.label} className="rounded-lg bg-gray-50 p-3">
                <div className="text-sm text-gray-500">{c.label}</div>
                <div className={`mt-1 text-2xl font-bold ${c.label.includes("লাভ") && c.now < 0 ? "text-red-600" : ""}`}>{c.money ? (c.now < 0 ? `-${taka(-c.now)}` : taka(c.now)) : c.now.toLocaleString()}</div>
                <div className={`text-xs ${diff === 0 ? "text-gray-500" : good ? "text-green-700" : "text-red-600"}`}>
                  {diff === 0 ? "গতকালের সমান" : `${diff > 0 ? "▲" : "▼"} ${c.money ? taka(Math.abs(diff)) : Math.abs(diff)}${pct != null ? ` (${Math.abs(pct)}%)` : ""} · গতকাল ${c.money ? (c.prev < 0 ? `-${taka(-c.prev)}` : taka(c.prev)) : c.prev}`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="card p-4">
            <div className="text-sm text-gray-500">{t.label}</div>
            <div className="mt-1 text-2xl font-bold">{t.value}</div>
          </div>
        ))}
      </div>

      <div className="card mt-4 p-4">
        <h2 className="mb-3 font-semibold">দিন অনুযায়ী বিক্রি</h2>
        <RevenueChart days={days} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-4 lg:col-span-2">
          <h2 className="mb-3 font-semibold">কোন প্রোডাক্ট কত বিক্রি</h2>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-gray-500"><th className="py-2">প্রোডাক্ট</th><th className="text-right">পরিমাণ</th><th className="text-right">আয়</th></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.name} className="border-b border-gray-100"><td className="py-2">{i.name}</td><td className="text-right">{i._sum.quantity}</td><td className="text-right font-medium">{taka(i._sum.lineTotal || 0)}</td></tr>
              ))}
              {!items.length && <tr><td colSpan={3} className="py-6 text-center text-gray-500">এই সময়ে কোনো বিক্রি নেই</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="space-y-4">
          <div className="card p-4">
            <h2 className="mb-3 font-semibold">স্ট্যাটাস অনুযায়ী</h2>
            <ul className="space-y-2 text-sm">
              {byStatus.map((s) => (
                <li key={s.status} className="flex items-center justify-between">
                  <Link href={`/admin/orders?status=${s.status}`} className={`rounded px-2 py-0.5 text-xs ${STATUS_COLOR[s.status]}`}>{STATUS_LABEL[s.status]}</Link>
                  <span>{s._count}টি · {taka(s._sum.total || 0)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t pt-3 text-sm"><Link href="/admin/abandoned" className="text-teal-700">অ্যাবান্ডনড চেকআউট: {abandoned}টি →</Link></div>
          </div>
          <div className="card p-4">
            <h2 className="mb-3 font-semibold">শীর্ষ জেলা</h2>
            <ul className="space-y-1 text-sm">{districts.map(([d, n]) => <li key={d} className="flex justify-between"><span>{d}</span><span>{n}টি</span></li>)}</ul>
          </div>
          {lowStock.length > 0 && (
            <div className="card border-orange-200 p-4">
              <h2 className="mb-3 flex items-center justify-between font-semibold text-orange-700">স্টক কম / শেষ <Link href="/admin/stock?status=attention" className="text-xs font-normal underline">পুরো স্টক হিসাব →</Link></h2>
              <ul className="space-y-1 text-sm">{lowStock.map((p) => <li key={p.id} className="flex justify-between"><Link href={`/admin/products/${p.id}`}>{p.name}</Link><span className={p.stock <= 0 ? "font-semibold text-red-600" : ""}>{p.stock}</span></li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
