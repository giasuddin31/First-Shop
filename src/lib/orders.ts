import "server-only";
import { db } from "./db";
import { STATUS_LABEL } from "./format";
import { syncOrderPoints } from "./points";
import { moveStock, moveVariantStock } from "./stock";
import { notifyStatus } from "./notify";
import type { OrderStatus, Prisma } from "@/generated/prisma/client";

export const INACTIVE: OrderStatus[] = ["CANCELLED", "RETURNED"];

/** কাস্টমারের মোট অর্ডার ও টাকা — ক্যান্সেল/রিটার্ন বাদে (প্রতিটা বদলের পর নতুন করে গোনা, তাই ভুল জমে না) */
export async function refreshCustomer(tx: Prisma.TransactionClient, customerId: string | null) {
  if (!customerId) return;
  const r = await tx.order.aggregate({ where: { customerId, status: { notIn: INACTIVE } }, _count: true, _sum: { total: true } });
  await tx.customer.update({ where: { id: customerId }, data: { ordersCount: r._count, totalSpent: r._sum.total ?? 0 } });
}

type StockItem = { productId: string | null; colorId: string | null; sizeId: string | null; color: string | null; size: string | null };

/** অর্ডারের লাইনটা কোন ভ্যারিয়েন্টের — পুরনো অর্ডারে শুধু নাম আছে, তখন নাম মিলিয়ে কালার/সাইজ খোঁজা */
export async function variantOfItem(tx: Prisma.TransactionClient, i: StockItem) {
  if (!i.productId) return { colorId: null, sizeId: null };
  const colorId = i.colorId ?? (i.color ? (await tx.productColor.findFirst({ where: { productId: i.productId, name: i.color }, select: { id: true } }))?.id ?? null : null);
  const sizeId = i.sizeId ?? (i.size ? (await tx.productSize.findFirst({ where: { productId: i.productId, name: i.size }, select: { id: true } }))?.id ?? null : null);
  return { colorId, sizeId };
}

/** স্ট্যাটাস বদল — ক্যান্সেল/রিটার্নে স্টক ফেরত, আবার চালু করলে স্টক কমে */
export async function changeStatus(id: string, status: OrderStatus, userName: string) {
  let changed = false;
  await db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!o || o.status === status) return;
    changed = true;
    const wasActive = !INACTIVE.includes(o.status);
    const nowActive = !INACTIVE.includes(status);
    // ক্যান্সেল/রিটার্নে স্টক ফেরত, আবার চালু করলে স্টক কমবে
    if (wasActive !== nowActive) {
      for (const i of o.items) {
        if (!i.productId) continue;
        const p = await tx.product.findUnique({ where: { id: i.productId }, select: { trackStock: true, variantStock: true } });
        if (!p?.trackStock) continue;
        if (p.variantStock) {
          const { colorId, sizeId } = await variantOfItem(tx, i);
          await moveVariantStock(tx, i.productId, colorId, sizeId, nowActive ? -i.quantity : i.quantity);
        }
        await moveStock(tx, i.productId, nowActive ? -i.quantity : i.quantity, nowActive ? "ORDER" : "CANCEL", {
          orderId: id, userName, note: `অর্ডার #${o.number}: ${STATUS_LABEL[status]}`,
        });
      }
    }
    await tx.order.update({
      where: { id },
      data: {
        status,
        codCollected: status === "DELIVERED" ? true : o.codCollected,
        logs: { create: { message: `স্ট্যাটাস: ${STATUS_LABEL[o.status]} → ${STATUS_LABEL[status]}`, userName } },
      },
    });
    // ডেলিভারি হলে পয়েন্ট যোগ, ক্যান্সেল/রিটার্নে কেটে নেওয়া
    await syncOrderPoints(tx, id, userName);
    await refreshCustomer(tx, o.customerId);
  });
  // কাস্টমারকে SMS (কনফার্ম / কুরিয়ারে / ডেলিভারড) — চালু থাকলে; SMS ব্যর্থ হলেও স্ট্যাটাস বদল আটকায় না
  if (changed) {
    const o = await db.order.findUnique({ where: { id }, select: { number: true, customerName: true, phone: true, total: true, courierName: true, trackingCode: true } });
    if (o) await notifyStatus(o, status).catch((e) => console.error("status SMS", e));
  }
}

