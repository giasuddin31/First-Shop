import "server-only";
import { db } from "./db";
import { STATUS_LABEL } from "./format";
import { syncOrderPoints } from "./points";
import { moveStock } from "./stock";
import type { OrderStatus } from "@/generated/prisma/client";

const INACTIVE: OrderStatus[] = ["CANCELLED", "RETURNED"];

/** স্ট্যাটাস বদল — ক্যান্সেল/রিটার্নে স্টক ফেরত, আবার চালু করলে স্টক কমে */
export async function changeStatus(id: string, status: OrderStatus, userName: string) {
  await db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!o || o.status === status) return;
    const wasActive = !INACTIVE.includes(o.status);
    const nowActive = !INACTIVE.includes(status);
    // ক্যান্সেল/রিটার্নে স্টক ফেরত, আবার চালু করলে স্টক কমবে
    if (wasActive !== nowActive) {
      for (const i of o.items) {
        if (!i.productId) continue;
        const p = await tx.product.findUnique({ where: { id: i.productId }, select: { trackStock: true } });
        if (!p?.trackStock) continue;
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
  });
}

