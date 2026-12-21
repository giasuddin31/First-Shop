import "server-only";
import { db } from "./db";
import { getSettings } from "./settings";

export type StockStatus = "out" | "low" | "ok" | "untracked";
export type StockFilter = { q?: string; cat?: string; status?: string; sort?: string };

export const STATUS_TEXT: Record<StockStatus, string> = { out: "স্টক শেষ", low: "স্টক কম", ok: "ঠিক আছে", untracked: "হিসাব রাখা হয় না" };

/** স্টক রিপোর্ট — প্রতিটা প্রোডাক্টের স্টক, গত ৩০ দিনের বিক্রি, স্টকের মূল্য আর কতদিন চলবে */
export async function stockReport(f: StockFilter) {
  const { inventory } = await getSettings("inventory");
  const defLow = Math.max(0, Number(inventory.lowStock) || 0);
  const since = new Date(Date.now() - 30 * 864e5);

  const [products, sold, cats] = await Promise.all([
    db.product.findMany({
      select: {
        id: true, name: true, sku: true, unit: true, price: true, costPrice: true, stock: true, trackStock: true, variantStock: true, lowStockAlert: true,
        active: true, categoryId: true, category: { select: { name: true, parent: { select: { name: true } } } },
        images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true } },
      },
      take: 5000,
    }),
    db.orderItem.groupBy({
      by: ["productId"],
      where: { productId: { not: null }, order: { createdAt: { gte: since }, status: { notIn: ["CANCELLED", "RETURNED"] } } },
      _sum: { quantity: true },
    }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }], select: { id: true, name: true, parentId: true } }),
  ]);
  const soldMap = new Map(sold.map((s) => [s.productId!, s._sum.quantity ?? 0]));

  const all = products.map((p) => {
    const low = p.lowStockAlert ?? defLow;
    const status: StockStatus = !p.trackStock ? "untracked" : p.stock <= 0 ? "out" : p.stock <= low ? "low" : "ok";
    const sold30 = soldMap.get(p.id) ?? 0;
    const units = p.trackStock ? Math.max(p.stock, 0) : 0;
    return {
      ...p, low, status, sold30,
      saleValue: units * p.price,
      costValue: p.costPrice != null ? units * p.costPrice : null,
      // গত ৩০ দিনের গড় বিক্রিতে স্টক আর কতদিন চলবে
      daysLeft: p.trackStock && sold30 > 0 ? Math.floor(units / (sold30 / 30)) : null,
      category: p.category ? (p.category.parent ? `${p.category.parent.name} › ${p.category.name}` : p.category.name) : null,
    };
  });

  const tracked = all.filter((p) => p.trackStock);
  const summary = {
    products: all.length,
    tracked: tracked.length,
    units: tracked.reduce((a, p) => a + Math.max(p.stock, 0), 0),
    saleValue: tracked.reduce((a, p) => a + p.saleValue, 0),
    costValue: tracked.reduce((a, p) => a + (p.costValue ?? 0), 0),
    noCost: tracked.filter((p) => p.costPrice == null && p.stock > 0).length,
    out: tracked.filter((p) => p.status === "out").length,
    low: tracked.filter((p) => p.status === "low").length,
  };

  // ফিল্টার — মূল ক্যাটাগরি বাছলে তার সাব-ক্যাটাগরির প্রোডাক্টও আসে
  let rows = all;
  const q = f.q?.trim().toLowerCase();
  if (q) rows = rows.filter((p) => p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q));
  if (f.cat === "none") rows = rows.filter((p) => !p.categoryId);
  else if (f.cat) {
    const ids = new Set([f.cat, ...cats.filter((c) => c.parentId === f.cat).map((c) => c.id)]);
    rows = rows.filter((p) => p.categoryId && ids.has(p.categoryId));
  }
  if (f.status === "attention") rows = rows.filter((p) => p.status === "out" || p.status === "low");
  else if (f.status && f.status in STATUS_TEXT) rows = rows.filter((p) => p.status === f.status);

  const rank: Record<StockStatus, number> = { out: 0, low: 1, ok: 2, untracked: 3 };
  const sorters: Record<string, (a: (typeof all)[number], b: (typeof all)[number]) => number> = {
    urgent: (a, b) => rank[a.status] - rank[b.status] || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9) || a.stock - b.stock,
    stock_asc: (a, b) => a.stock - b.stock,
    stock_desc: (a, b) => b.stock - a.stock,
    sold: (a, b) => b.sold30 - a.sold30,
    value: (a, b) => b.saleValue - a.saleValue,
    name: (a, b) => a.name.localeCompare(b.name, "bn"),
  };
  rows = [...rows].sort(sorters[f.sort || "urgent"] ?? sorters.urgent);

  // ক্যাটাগরি ড্রপডাউন: মূল ক্যাটাগরির নিচে সাব-ক্যাটাগরি
  const catOptions = cats.filter((c) => !c.parentId).flatMap((c) => [
    { id: c.id, name: c.name },
    ...cats.filter((s) => s.parentId === c.id).map((s) => ({ id: s.id, name: `— ${s.name}` })),
  ]);
  return { rows, summary, catOptions, defLow };
}
