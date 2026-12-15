"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { changeStatus } from "@/lib/orders";
import { bookParcel, parcelStatus, mapCourierStatus, fraudCheck, type CourierName, type FraudResult } from "@/lib/couriers";
import { normalizePhone } from "@/lib/format";

const COURIERS: CourierName[] = ["Steadfast", "Pathao"];

async function sendOne(id: string, courier: CourierName, userName: string) {
  const o = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!o) throw new Error("অর্ডার পাওয়া যায়নি");
  if (o.consignmentId) throw new Error(`#${o.number} আগেই ${o.courierName}-এ পাঠানো হয়েছে`);
  if (o.status === "CANCELLED" || o.status === "RETURNED") throw new Error(`#${o.number} ক্যান্সেল/রিটার্ন অর্ডার`);
  const b = await bookParcel(courier, o);
  await db.order.update({
    where: { id },
    data: {
      courierName: courier, consignmentId: b.consignmentId, trackingCode: b.trackingCode || b.consignmentId,
      courierStatus: b.status, courierSyncedAt: new Date(),
      logs: { create: { message: `${courier}-এ পাঠানো হয়েছে (কনসাইনমেন্ট ${b.consignmentId})`, userName } },
    },
  });
  await changeStatus(id, "SHIPPED", userName);
}

export async function sendToCourier(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const id = String(form.get("id"));
  const courier = String(form.get("courier")) as CourierName;
  if (!COURIERS.includes(courier)) return;
  try {
    await sendOne(id, courier, u.name);
  } catch (e) {
    redirect(`/admin/orders/${id}?error=${encodeURIComponent((e as Error).message)}`);
  }
  redirect(`/admin/orders/${id}?saved=1`);
}

export async function bulkSendToCourier(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const courier = String(form.get("courier")) as CourierName;
  const ids = form.getAll("ids").map(String).slice(0, 100);
  if (!COURIERS.includes(courier) || !ids.length) redirect("/admin/orders?error=" + encodeURIComponent("কুরিয়ার ও অর্ডার সিলেক্ট করুন"));
  let ok = 0;
  const fails: string[] = [];
  for (const id of ids) {
    try {
      await sendOne(id, courier, u.name);
      ok++;
    } catch (e) {
      fails.push((e as Error).message);
    }
  }
  revalidatePath("/admin/orders");
  if (fails.length) redirect(`/admin/orders?error=${encodeURIComponent(`${ok}টি পাঠানো হয়েছে। ব্যর্থ: ${fails.slice(0, 3).join(" | ")}`)}`);
  redirect(`/admin/orders?status=SHIPPED&saved=1`);
}

/** কুরিয়ার থেকে সর্বশেষ স্ট্যাটাস এনে অর্ডার আপডেট */
async function syncOrder(id: string, userName: string) {
  const o = await db.order.findUnique({ where: { id } });
  if (!o?.consignmentId || !COURIERS.includes(o.courierName as CourierName)) return null;
  const status = await parcelStatus(o.courierName as CourierName, o.consignmentId);
  await db.order.update({ where: { id }, data: { courierStatus: status, courierSyncedAt: new Date() } });
  const mapped = mapCourierStatus(status);
  if (mapped && mapped !== o.status) await changeStatus(id, mapped, userName);
  return status;
}

export async function syncCourierStatus(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const id = String(form.get("id"));
  try {
    await syncOrder(id, `${u.name} (কুরিয়ার সিঙ্ক)`);
  } catch (e) {
    redirect(`/admin/orders/${id}?error=${encodeURIComponent((e as Error).message)}`);
  }
  redirect(`/admin/orders/${id}?saved=1`);
}

export async function syncAllShipped() {
  const u = await requireAdmin("orders.edit");
  const list = await db.order.findMany({ where: { status: "SHIPPED", consignmentId: { not: null } }, orderBy: { courierSyncedAt: "asc" }, take: 100, select: { id: true } });
  let changed = 0, failed = 0;
  for (const o of list) {
    try {
      const before = await db.order.findUnique({ where: { id: o.id }, select: { status: true } });
      await syncOrder(o.id, `${u.name} (কুরিয়ার সিঙ্ক)`);
      const after = await db.order.findUnique({ where: { id: o.id }, select: { status: true } });
      if (before?.status !== after?.status) changed++;
    } catch {
      failed++;
    }
  }
  revalidatePath("/admin/orders");
  redirect(`/admin/orders?status=SHIPPED&error=${encodeURIComponent(`${list.length}টি চেক করা হয়েছে, ${changed}টির স্ট্যাটাস বদলেছে${failed ? `, ${failed}টি ব্যর্থ` : ""}`)}`);
}

export async function runFraudCheck(phone: string, force: boolean): Promise<FraudResult[]> {
  await requireAdmin("orders.view");
  const p = normalizePhone(phone);
  if (!p) return [];
  return fraudCheck(p, force);
}
