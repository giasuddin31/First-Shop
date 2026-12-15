import { db } from "@/lib/db";
import { currentAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { csvResponse } from "@/lib/csv";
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
    if (q) where.OR = [{ phone: { contains: q } }, { customerName: { contains: q, mode: "insensitive" } }];
    const from = sp.get("from"), to = sp.get("to");
    if (from || to) where.createdAt = { ...(from ? { gte: new Date(`${from}T00:00:00+06:00`) } : {}), ...(to ? { lt: new Date(new Date(`${to}T00:00:00+06:00`).getTime() + 864e5) } : {}) };
    const orders = await db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 5000, include: { items: true } });
    // কলামগুলো Steadfast/Pathao বাল্ক আপলোডের সাথে মিলিয়ে রাখা
    return csvResponse(`orders-${stamp}.csv`, [
      ["Invoice", "Name", "Phone", "Address", "District", "COD Amount", "Items", "Note", "Status", "Date"],
      ...orders.map((o) => [
        o.number, o.customerName, o.phone, o.address, o.district, o.codCollected ? 0 : o.total,
        o.items.map((i) => `${i.name}${i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join("/")})` : ""} x${i.quantity}`).join("; "),
        o.notes || "", STATUS_LABEL[o.status], dateTime(o.createdAt),
      ]),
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
  return new Response("Forbidden", { status: 403 });
}
