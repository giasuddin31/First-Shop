import { db } from "@/lib/db";
import { currentAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { csvResponse } from "@/lib/csv";
import { codDue } from "@/lib/due";
import { stockReport, STATUS_TEXT } from "@/lib/stock-report";
import { salesReport } from "@/lib/sales-report";
import { profitReport } from "@/lib/profit";
import { IMPORT_COLUMNS } from "@/lib/product-import";
import { dateTime, STATUS_LABEL } from "@/lib/format";
import type { OrderStatus, Prisma } from "@/generated/prisma/client";

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const u = await currentAdmin();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const { kind } = await params;
  const sp = new URL(req.url).searchParams;
  const stamp = new Date().toISOString().slice(0, 10);

  if (kind === "orders" && can(u.permissions, "orders.view")) {
    const where: Prisma.OrderWhereInput = {};
    const st = sp.get("status");
    if (st && st in STATUS_LABEL) where.status = st as OrderStatus;
    const q = sp.get("q");
    if (q) where.OR = [{ phone: { contains: q } }, { customerName: { contains: q } }];
    const from = sp.get("from"), to = sp.get("to");
    if (from || to) where.createdAt = { ...(from ? { gte: new Date(`${from}T00:00:00+06:00`) } : {}), ...(to ? { lt: new Date(new Date(`${to}T00:00:00+06:00`).getTime() + 864e5) } : {}) };
    const orders = await db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 5000, include: { items: true } });
    // কলামগুলো Steadfast/Pathao বাল্ক আপলোডের সাথে মিলিয়ে রাখা
    return csvResponse(`orders-${stamp}.csv`, [
      ["Invoice", "Name", "Phone", "Address", "District", "COD Amount", "Items", "Note", "Status", "Date"],
      ...orders.map((o) => [
        o.number, o.customerName, o.phone, o.address, o.district, codDue(o),
        o.items.map((i) => `${i.name}${i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join("/")})` : ""} x${i.quantity}`).join("; "),
        o.notes || "", STATUS_LABEL[o.status], dateTime(o.createdAt),
      ]),
    ]);
  }

  if (kind === "profit" && can(u.permissions, "profit.view")) {
    const r = await profitReport({ from: sp.get("from"), to: sp.get("to"), group: sp.get("group") });
    const line = (x: (typeof r.rows)[number], label: string) => [label, x.orders, x.counted, x.cancelled, x.returned, x.sales, x.productCost, x.courier, x.cod, x.returnLoss, x.ads, x.expenses, x.profit];
    return csvResponse(`profit-${r.from}-to-${r.to}.csv`, [
      ["Date", "All orders", "Counted orders", "Cancelled", "Returned", "Sales", "Product cost", "Courier", "COD charge", "Return loss", "Ad spend", "Other expenses", "Net profit"],
      ...r.rows.map((x) => line(x, x.key)),
      line(r.totals, "TOTAL"),
    ]);
  }

  if (kind === "customers" && can(u.permissions, "customers.export")) {
    const cs = await db.customer.findMany({ orderBy: { lastOrderAt: "desc" }, take: 50000 });
    return csvResponse(`customers-${stamp}.csv`, [
      ["Name", "Phone", "Address", "District", "Orders", "Total Spent", "First Order", "Last Order"],
      ...cs.map((c) => [c.name, c.phone, c.address, c.district, c.ordersCount, c.totalSpent, dateTime(c.firstOrderAt), dateTime(c.lastOrderAt)]),
    ]);
  }

  if (kind === "abandoned" && can(u.permissions, "customers.export")) {
    const rows = await db.abandonedCheckout.findMany({ where: { recovered: false }, orderBy: { updatedAt: "desc" }, take: 50000 });
    return csvResponse(`abandoned-${stamp}.csv`, [
      ["Name", "Phone", "Address", "District", "Cart", "Total", "Date"],
      ...rows.map((a) => [a.name, a.phone, a.address, a.district, (a.cart as { name: string; quantity: number }[]).map((c) => `${c.name} x${c.quantity}`).join("; "), a.total, dateTime(a.updatedAt)]),
    ]);
  }
  // ইমপোর্টের নমুনা ফাইল — এই কলামগুলোই আপলোডে পড়া হয়
  if (kind === "product-template" && can(u.permissions, "products.edit")) {
    return csvResponse("nitto-products-template.csv", [
      IMPORT_COLUMNS.map((c) => c.label),
      ["মিনিকেট চাল", 420, 460, 380, "৫ কেজি", "চাল, ডাল ও আটা", "চাল", 25, 4, "RICE-5KG", "", "", "নতুন মৌসুমের চাল", "", "হ্যাঁ"],
      ["কটন টি-শার্ট", 650, 850, "", "", "ফ্যাশন", "ছেলেদের পোশাক", "", 6, "", "কালো, সাদা, নেভি", "M, L, XL", "", "", "হ্যাঁ"],
    ]);
  }
  // সব প্রোডাক্ট একই ফরম্যাটে — Excel-এ দাম/স্টক বদলে আবার আপলোড করা যায়
  if (kind === "products" && can(u.permissions, "products.view")) {
    const ps = await db.product.findMany({
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }], take: 20000,
      include: { category: { include: { parent: true } }, colors: { orderBy: { sortOrder: "asc" } }, sizes: { orderBy: { sortOrder: "asc" } }, images: { take: 1, orderBy: { sortOrder: "asc" } } },
    });
    return csvResponse(`products-${stamp}.csv`, [
      IMPORT_COLUMNS.map((c) => c.label),
      ...ps.map((p) => {
        const root = p.category?.parent ?? p.category;
        return [p.name, p.price, p.compareAtPrice ?? "", p.costPrice ?? "", p.unit ?? "", root?.name ?? "", p.category?.parent ? p.category.name : "",
          p.trackStock ? p.stock : "", p.points, p.sku ?? "", p.colors.map((c) => c.name).join(", "), p.sizes.map((x) => x.name).join(", "),
          p.shortDescription ?? "", p.images[0]?.url ?? "", p.active ? "হ্যাঁ" : "না"];
      }),
    ]);
  }
  if (kind === "sales" && can(u.permissions, "dashboard.view")) {
    const g = (k: string) => sp.get(k) || undefined;
    const r = await salesReport({ from: g("from"), to: g("to"), status: g("status"), cat: g("cat"), q: g("q"), sort: g("sort") });
    const t = r.totals;
    return csvResponse(`sales-${r.from}-to-${r.to}.csv`, [
      ["Product", "Category", "Orders", "Units", "MRP value", "MRP discount", "Offer discount", "Coupon discount", "Total discount", "Net sales", "Cost", "Profit"],
      ...r.rows.map((p) => [p.name, p.category || "", p.orders, p.units, p.mrpValue, p.mrpDiscount, p.offerDiscount, p.couponDiscount, p.discount, p.net, p.costKnown ? p.cost : "", p.profit ?? ""]),
      ["TOTAL", "", r.filtered ? "" : t.orders, t.units, t.mrpValue, t.mrpDiscount, t.offerDiscount, t.couponDiscount, t.discount, t.net, t.cost || "", t.profit ?? ""],
      [],
      ["Period", `${r.from} to ${r.to}`], ["Delivery charges", r.filtered ? "" : t.delivery], ["Order totals incl. delivery", r.filtered ? "" : t.grand],
    ]);
  }
  if (kind === "stock" && can(u.permissions, "products.view")) {
    const { rows } = await stockReport({ q: sp.get("q") || undefined, cat: sp.get("cat") || undefined, status: sp.get("status") || undefined, sort: sp.get("sort") || undefined });
    return csvResponse(`stock-${stamp}.csv`, [
      ["Product", "SKU", "Unit", "Category", "Stock", "Status", "Sold (30 days)", "Days left", "Price", "Cost price", "Stock value (price)", "Stock value (cost)", "Active"],
      ...rows.map((p) => [
        p.name, p.sku || "", p.unit || "", p.category || "", p.trackStock ? p.stock : "", STATUS_TEXT[p.status], p.sold30, p.daysLeft ?? "",
        p.price, p.costPrice ?? "", p.trackStock ? p.saleValue : "", p.costValue ?? "", p.active ? "Yes" : "No",
      ]),
    ]);
  }
  return new Response("Forbidden", { status: 403 });
}
