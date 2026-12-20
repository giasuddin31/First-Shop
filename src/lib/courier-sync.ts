import "server-only";
import { db } from "./db";
import { changeStatus } from "./orders";
import { isCourier, mapCourierStatus, parcelStatus } from "./couriers";

/** কুরিয়ার থেকে সর্বশেষ স্ট্যাটাস এনে অর্ডার আপডেট — ডেলিভারড/রিটার্ন হলে অর্ডারের স্ট্যাটাসও বদলায় */
export async function syncOrder(id: string, userName: string) {
  const o = await db.order.findUnique({ where: { id } });
  if (!o?.consignmentId || !isCourier(o.courierName)) return null;
  const status = await parcelStatus(o.courierName, o.consignmentId);
  await db.order.update({ where: { id }, data: { courierStatus: status, courierSyncedAt: new Date() } });
  const mapped = mapCourierStatus(status);
  if (mapped && mapped !== o.status) await changeStatus(id, mapped, userName);
  return status;
}

/** সব "কুরিয়ারে পাঠানো" অর্ডার একসাথে সিঙ্ক (সবচেয়ে পুরোনো সিঙ্ক আগে) */
export async function syncShipped(userName: string, limit = 100) {
  const list = await db.order.findMany({ where: { status: "SHIPPED", consignmentId: { not: null } }, orderBy: { courierSyncedAt: "asc" }, take: limit, select: { id: true, status: true } });
  let changed = 0, failed = 0;
  for (const o of list) {
    try {
      await syncOrder(o.id, userName);
      const after = await db.order.findUnique({ where: { id: o.id }, select: { status: true } });
      if (after?.status !== o.status) changed++;
    } catch {
      failed++;
    }
  }
  return { checked: list.length, changed, failed };
}
