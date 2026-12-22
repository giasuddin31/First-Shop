"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { changeStatus } from "@/lib/orders";
import { bookParcel, fraudCheck, isCourier, type CourierName, type FraudResult } from "@/lib/couriers";
import { syncOrder, syncShipped } from "@/lib/courier-sync";
import { normalizePhone } from "@/lib/format";

async function sendOne(id: string, courier: CourierName, userName: string) {
  const o = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!o) throw new Error("অর্ডার পাওয়া যায়নি");
  if (o.consignmentId) throw new Error(`#${o.number} আগেই ${o.courierName}-এ পাঠানো হয়েছে`);
  if (o.status === "CANCELLED" || o.status === "RETURNED") throw new Error(`#${o.number} ক্যান্সেল/রিটার্ন অর্ডার`);
  if (o.status === "HOLD") throw new Error(`#${o.number} হোল্ডে আছে — কল করে যাচাইয়ের পর কনফার্ম করে তারপর পাঠান`);
  // কাস্টমার TrxID দিয়েছেন কিন্তু মেলানো হয়নি — এখন পাঠালে তার কাছে পুরো টাকা আবার চাওয়া হতো
  if (o.advanceTrx && o.advancePaid < o.advanceDue) throw new Error(`#${o.number} এর অগ্রিমের TrxID মিলিয়ে "টাকা পেয়েছি" চাপুন (না পেলে টাকা ০ দিয়ে TrxID মুছে সেভ করুন), তারপর পাঠান`);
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
  if (!isCourier(courier)) return;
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
  if (!isCourier(courier) || !ids.length) redirect("/admin/orders?error=" + encodeURIComponent("কুরিয়ার ও অর্ডার সিলেক্ট করুন"));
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
  const r = await syncShipped(`${u.name} (কুরিয়ার সিঙ্ক)`);
  revalidatePath("/admin/orders");
  redirect(`/admin/orders?status=SHIPPED&error=${encodeURIComponent(`${r.checked}টি চেক করা হয়েছে, ${r.changed}টির স্ট্যাটাস বদলেছে${r.failed ? `, ${r.failed}টি ব্যর্থ` : ""}`)}`);
}

export async function runFraudCheck(phone: string, force: boolean): Promise<FraudResult[]> {
  await requireAdmin("orders.view");
  const p = normalizePhone(phone);
  if (!p) return [];
  return fraudCheck(p, force);
}
