import "server-only";
import { db } from "./db";
import { getSettings, type Settings } from "./settings";
import { dhakaDate } from "./sales-report";

// ─────────────────────────────────────────────────────────────
// আসল লাভ-ক্ষতি: বিক্রি − কেনা দাম − কুরিয়ার − COD চার্জ − রিটার্ন লস − অ্যাড খরচ − অন্যান্য খরচ
// ─────────────────────────────────────────────────────────────

const dayStart = (s: string) => new Date(`${s}T00:00:00+06:00`);
const isDay = (s?: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(dayStart(s).getTime());

export type ProfitRow = {
  key: string; // YYYY-MM-DD বা YYYY-MM
  orders: number; // মোট অর্ডার (সব স্ট্যাটাস)
  counted: number; // হিসাবে ধরা অর্ডার
  returned: number;
  cancelled: number;
  sales: number; // কাস্টমারের দেওয়া মোট (ডেলিভারি চার্জসহ)
  productCost: number;
  costMissing: number; // কেনা দাম ছাড়া কয়টা লাইন
  courier: number;
  cod: number;
  returnLoss: number;
  ads: number; // টাকায়
  expenses: number;
  profit: number;
};

const empty = (key: string): ProfitRow => ({
  key, orders: 0, counted: 0, returned: 0, cancelled: 0, sales: 0, productCost: 0, costMissing: 0,
  courier: 0, cod: 0, returnLoss: 0, ads: 0, expenses: 0, profit: 0,
});

/** অ্যাড খরচ টাকায় — ক্যাম্পেইন বাছাই (বাদ দেওয়া / নামের শব্দ) মেনে */
export function adSpendBdt(
  rows: { campaignId: string; campaignName: string | null; currency: string; spend: number; source: string }[],
  ads: Settings["ads"],
) {
  const excluded = new Set(Array.isArray(ads.excludedCampaigns) ? ads.excludedCampaigns : []);
  const kw = ads.campaignKeyword.trim().toLowerCase();
  const rate = Number(ads.usdRate) || 0;
  let total = 0;
  for (const r of rows) {
    if (r.source === "api") {
      if (excluded.has(r.campaignId)) continue;
      if (kw && !(r.campaignName || "").toLowerCase().includes(kw)) continue;
    }
    total += r.currency === "BDT" ? r.spend : r.spend * rate;
  }
  return Math.round(total);
}

/** একটা অর্ডারের কুরিয়ার খরচ — অর্ডারে আসল চার্জ লেখা থাকলে সেটা, নাহলে সেটিংসের আনুমানিক */
export function courierCostOf(o: { courierCharge: number | null; deliveryCharge: number }, p: Settings["profit"]) {
  if (o.courierCharge != null) return o.courierCharge;
  return Number(p.courierCost) > 0 ? Number(p.courierCost) : o.deliveryCharge;
}

export async function profitReport(opts: { from?: string | null; to?: string | null; group?: string | null }) {
  const today = dhakaDate(new Date());
  const to = isDay(opts.to) ? opts.to! : today;
  const from = isDay(opts.from) ? opts.from! : dhakaDate(new Date(dayStart(to).getTime() - 29 * 864e5));
  const group = opts.group === "month" ? "month" : "day";
  const { profit: p, ads } = await getSettings("profit", "ads");

  const [orders, adRows, expenses] = await Promise.all([
    db.order.findMany({
      where: { createdAt: { gte: dayStart(from), lt: new Date(dayStart(to).getTime() + 864e5) } },
      take: 100000,
      select: {
        status: true, total: true, deliveryCharge: true, courierCharge: true, codCollected: true, createdAt: true,
        items: { select: { quantity: true, costPrice: true, product: { select: { costPrice: true } } } },
      },
    }),
    db.adSpend.findMany({ where: { date: { gte: from, lte: to } } }),
    db.expense.findMany({ where: { date: { gte: from, lte: to } } }),
  ]);

  const keyOf = (d: string) => (group === "month" ? d.slice(0, 7) : d);
  const map = new Map<string, ProfitRow>();
  // খালি দিনগুলোও দেখানো
  for (let t = dayStart(from).getTime(); t <= dayStart(to).getTime(); t += 864e5) {
    const k = keyOf(dhakaDate(new Date(t)));
    if (!map.has(k)) map.set(k, empty(k));
  }
  const row = (d: string) => {
    const k = keyOf(d);
    if (!map.has(k)) map.set(k, empty(k));
    return map.get(k)!;
  };

  for (const o of orders) {
    const r = row(dhakaDate(o.createdAt));
    r.orders++;
    if (o.status === "CANCELLED") { r.cancelled++; continue; }
    if (o.status === "RETURNED") { r.returned++; r.returnLoss += Number(p.returnCost) || 0; continue; }
    if (p.basis === "delivered" && o.status !== "DELIVERED") continue;
    r.counted++;
    r.sales += o.total;
    for (const i of o.items) {
      const c = i.costPrice ?? i.product?.costPrice ?? null;
      if (c == null) r.costMissing++;
      else r.productCost += c * i.quantity;
    }
    r.courier += courierCostOf(o, p);
    // অনলাইনে আগেই পেমেন্ট হলে (codCollected আগে থেকেই true এবং ডেলিভারড নয়) COD চার্জ লাগে না
    const codAmount = o.codCollected && o.status !== "DELIVERED" ? 0 : o.total;
    r.cod += Math.round((codAmount * (Number(p.codPercent) || 0)) / 100);
  }

  const adsByDay = new Map<string, typeof adRows>();
  for (const a of adRows) adsByDay.set(a.date, [...(adsByDay.get(a.date) ?? []), a]);
  for (const [d, list] of adsByDay) row(d).ads += adSpendBdt(list, ads);
  for (const e of expenses) row(e.date).expenses += e.amount;

  const rows = [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
  const totals = empty("total");
  for (const r of rows) {
    r.profit = r.sales - r.productCost - r.courier - r.cod - r.returnLoss - r.ads - r.expenses;
    for (const k of Object.keys(totals) as (keyof ProfitRow)[]) if (k !== "key") (totals[k] as number) += r[k] as number;
  }
  return { from, to, group, rows, totals, basis: p.basis };
}

/** আজ আর গতকালের হিসাব — মাস্টার ড্যাশবোর্ডের জন্য */
export async function todayVsYesterday() {
  const today = dhakaDate(new Date());
  const yesterday = dhakaDate(new Date(dayStart(today).getTime() - 864e5));
  const r = await profitReport({ from: yesterday, to: today, group: "day" });
  const find = (d: string) => r.rows.find((x) => x.key === d) ?? empty(d);
  return { today: find(today), yesterday: find(yesterday), basis: r.basis };
}
