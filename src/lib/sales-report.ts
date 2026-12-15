import "server-only";
import { db } from "./db";
import type { OrderStatus, Prisma } from "@/generated/prisma/client";

export type SalesFilter = { from?: string; to?: string; status?: string; cat?: string; q?: string; sort?: string };

export const dhakaDate = (d: Date) => new Date(d.getTime() + 6 * 3600e3).toISOString().slice(0, 10);
const dayStart = (s: string) => new Date(`${s}T00:00:00+06:00`);
const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(dayStart(s).getTime());

export const SALES_STATUS: Record<string, string> = {
  valid: "ক্যান্সেল/রিটার্ন বাদে সব",
  delivered: "শুধু ডেলিভারড",
  all: "সব অর্ডার",
};

type Row = {
  key: string; productId: string | null; name: string; category: string | null; image: string | null;
  orders: number; units: number;
  mrpValue: number; // MRP ধরে মোট দাম
  saleValue: number; // বিক্রয় দামে (অফার ও কুপনের আগে)
  mrpDiscount: number; // MRP থেকে বিক্রয় দামের পার্থক্য
  offerDiscount: number; // আপসেল/অফার ছাড়
  couponDiscount: number; // কুপনের ছাড় (অর্ডারের লাইনগুলোতে ভাগ করে)
  net: number; // আসলে যত টাকায় বিক্রি
  cost: number; costKnown: boolean; // কেনা দাম জানা থাকলে লাভ
};

/** কোন প্রোডাক্ট কত বিক্রি, কত ছাড়, মোট কত টাকা — তারিখ অনুযায়ী */
export async function salesReport(f: SalesFilter) {
  const today = dhakaDate(new Date());
  const to = isDay(f.to) ? f.to! : today;
  const from = isDay(f.from) ? f.from! : dhakaDate(new Date(dayStart(to).getTime() - 29 * 864e5));
  const status = f.status && f.status in SALES_STATUS ? f.status : "valid";

  const where: Prisma.OrderWhereInput = { createdAt: { gte: dayStart(from), lt: new Date(dayStart(to).getTime() + 864e5) } };
  if (status === "valid") where.status = { notIn: ["CANCELLED", "RETURNED"] as OrderStatus[] };
  if (status === "delivered") where.status = "DELIVERED";

  const [orders, cats] = await Promise.all([
    db.order.findMany({
      where, take: 50000,
      select: {
        id: true, discount: true, deliveryCharge: true, total: true,
        items: {
          select: {
            productId: true, name: true, image: true, unitPrice: true, quantity: true, discount: true, lineTotal: true, mrp: true, costPrice: true,
            product: { select: { compareAtPrice: true, costPrice: true, categoryId: true, category: { select: { name: true, parentId: true, parent: { select: { name: true } } } } } },
          },
        },
      },
    }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, parentId: true } }),
  ]);

  const catIds = f.cat ? new Set([f.cat, ...cats.filter((c) => c.parentId === f.cat).map((c) => c.id)]) : null;
  const q = f.q?.trim().toLowerCase();
  const map = new Map<string, Row & { orderIds: Set<string> }>();
  const totals = { orders: orders.length, units: 0, mrpValue: 0, saleValue: 0, mrpDiscount: 0, offerDiscount: 0, couponDiscount: 0, net: 0, delivery: 0, grand: 0, cost: 0, costKnownNet: 0 };

  for (const o of orders) {
    totals.delivery += o.deliveryCharge;
    totals.grand += o.total;
    const base = o.items.reduce((a, i) => a + i.lineTotal, 0);
    // কুপনের ছাড় লাইনগুলোর দামের অনুপাতে ভাগ; শেষ লাইনে বাকিটা যাতে যোগফল ঠিক থাকে
    let left = o.discount;
    o.items.forEach((i, idx) => {
      const share = idx === o.items.length - 1 ? left : base ? Math.round((o.discount * i.lineTotal) / base) : 0;
      left -= share;
      if (catIds && !(i.product?.categoryId && catIds.has(i.product.categoryId))) return;
      if (q && !i.name.toLowerCase().includes(q)) return;

      // পুরোনো অর্ডারে MRP সেভ ছিল না — তখন প্রোডাক্টের এখনকার MRP ধরা হয়
      const mrp = i.mrp ?? (i.product?.compareAtPrice && i.product.compareAtPrice > i.unitPrice ? i.product.compareAtPrice : null);
      const unitMrp = mrp && mrp > i.unitPrice ? mrp : i.unitPrice;
      const cost = i.costPrice ?? i.product?.costPrice ?? null;
      const key = i.productId || `name:${i.name}`;
      let r = map.get(key);
      if (!r) {
        const c = i.product?.category;
        r = {
          key, productId: i.productId, name: i.name, image: i.image, category: c ? (c.parent ? `${c.parent.name} › ${c.name}` : c.name) : null,
          orders: 0, units: 0, mrpValue: 0, saleValue: 0, mrpDiscount: 0, offerDiscount: 0, couponDiscount: 0, net: 0, cost: 0, costKnown: true, orderIds: new Set(),
        };
        map.set(key, r);
      }
      const net = i.lineTotal - share;
      r.orderIds.add(o.id);
      r.units += i.quantity;
      r.mrpValue += unitMrp * i.quantity;
      r.saleValue += i.unitPrice * i.quantity;
      r.mrpDiscount += (unitMrp - i.unitPrice) * i.quantity;
      r.offerDiscount += i.discount;
      r.couponDiscount += share;
      r.net += net;
      if (cost == null) r.costKnown = false;
      else { r.cost += cost * i.quantity; totals.cost += cost * i.quantity; totals.costKnownNet += net; }
    });
  }

  const rows = [...map.values()].map(({ orderIds, ...r }) => ({ ...r, orders: orderIds.size, discount: r.mrpDiscount + r.offerDiscount + r.couponDiscount, profit: r.costKnown ? r.net - r.cost : null }));
  for (const r of rows) {
    totals.units += r.units; totals.mrpValue += r.mrpValue; totals.saleValue += r.saleValue;
    totals.mrpDiscount += r.mrpDiscount; totals.offerDiscount += r.offerDiscount; totals.couponDiscount += r.couponDiscount; totals.net += r.net;
  }
  const sorters: Record<string, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> = {
    net: (a, b) => b.net - a.net,
    units: (a, b) => b.units - a.units,
    discount: (a, b) => b.discount - a.discount,
    profit: (a, b) => (b.profit ?? -1e12) - (a.profit ?? -1e12),
    name: (a, b) => a.name.localeCompare(b.name, "bn"),
  };
  rows.sort(sorters[f.sort || "net"] ?? sorters.net);

  const catOptions = cats.filter((c) => !c.parentId).flatMap((c) => [
    { id: c.id, name: c.name },
    ...cats.filter((s) => s.parentId === c.id).map((s) => ({ id: s.id, name: `— ${s.name}` })),
  ]);
  const filtered = !!(catIds || q);
  return {
    from, to, status, rows, catOptions, filtered,
    totals: { ...totals, discount: totals.mrpDiscount + totals.offerDiscount + totals.couponDiscount, profit: totals.costKnownNet ? totals.costKnownNet - totals.cost : null },
  };
}

/** তারিখের শর্টকাট (ঢাকার সময়): [নাম, থেকে, পর্যন্ত] */
export function datePresets(): [string, string, string][] {
  const today = dhakaDate(new Date());
  const ago = (n: number) => dhakaDate(new Date(Date.now() - n * 864e5));
  const [y, m] = today.split("-").map(Number);
  const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
  const prevStart = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}-01`;
  const prevEnd = dhakaDate(new Date(dayStart(monthStart).getTime() - 864e5));
  return [["আজ", today, today], ["গত ৭ দিন", ago(6), today], ["গত ৩০ দিন", ago(29), today], ["এই মাস", monthStart, today], ["গত মাস", prevStart, prevEnd]];
}
