"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { normalizePhone, STATUS_LABEL } from "@/lib/format";
import type { OrderStatus } from "@/generated/prisma/client";
import { after } from "next/server";
import { changeStatus, INACTIVE } from "@/lib/orders";
import { saveManualOrder, type ManualOrderInput } from "@/lib/manual-order";
import { UserError } from "@/lib/stock";
import { notifyNewOrder } from "@/lib/notify";
import { pushOrderToSheet } from "@/lib/integrations";

const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];

export async function setOrderStatus(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const id = String(form.get("id"));
  const status = String(form.get("status")) as OrderStatus;
  if (!STATUSES.includes(status)) return;
  await changeStatus(id, status, u.name);
  revalidatePath("/admin/orders");
}

export async function bulkOrderStatus(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const status = String(form.get("status")) as OrderStatus;
  const ids = form.getAll("ids").map(String).slice(0, 200);
  if (!STATUSES.includes(status)) return;
  for (const id of ids) await changeStatus(id, status, u.name);
  revalidatePath("/admin/orders");
}

export async function updateOrder(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const id = String(form.get("id"));
  const phone = normalizePhone(String(form.get("phone") || ""));
  const s = (k: string, max = 300) => String(form.get(k) || "").trim().slice(0, max) || null;
  if (!phone) redirect(`/admin/orders/${id}?error=${encodeURIComponent("মোবাইল নম্বর সঠিক নয়")}`);
  await db.order.update({
    where: { id },
    data: {
      customerName: s("customerName", 100) || "—",
      phone,
      address: s("address") || "—",
      district: s("district", 80) || "—",
      notes: s("notes", 500),
      courierName: s("courierName", 60),
      trackingCode: s("trackingCode", 80),
      adminNote: s("adminNote", 1000),
      codCollected: form.get("codCollected") === "on",
      logs: { create: { message: "অর্ডারের তথ্য আপডেট করা হয়েছে", userName: u.name } },
    },
  });
  revalidatePath(`/admin/orders/${id}`);
  redirect(`/admin/orders/${id}?saved=1`);
}

/** ফোন/Facebook-এর অর্ডার তৈরি, বা আগের অর্ডারের প্রোডাক্ট/দাম বদল */
export async function submitManualOrder(input: ManualOrderInput): Promise<{ error: string }> {
  const u = await requireAdmin("orders.edit");
  let id: string;
  try {
    id = await saveManualOrder(input, u.name);
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    console.error("manual order", e);
    return { error: "সেভ করা যায়নি, আবার চেষ্টা করুন" };
  }
  if (!input.id) {
    after(async () => {
      const o = await db.order.findUnique({ where: { id }, include: { items: true } });
      if (!o) return;
      await notifyNewOrder(o);
      await pushOrderToSheet(o).catch((e) => console.error("Google Sheet", e));
    });
  }
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${id}?saved=1`);
}

/** অগ্রিম টাকা (bKash/Nagad) পাওয়া গেছে — কুরিয়ারের COD থেকে বাদ যাবে। ০ দিলে আগেরটা বাতিল */
export async function recordAdvance(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const id = String(form.get("id"));
  const back = (e: string) => redirect(`/admin/orders/${id}?error=${encodeURIComponent(e)}`);
  const amount = Math.round(Number(form.get("amount")));
  const o = await db.order.findUnique({ where: { id } });
  if (!o) return;
  if (o.paymentStatus === "PAID") back("এই অর্ডার অনলাইনে পুরো পরিশোধিত");
  if (o.consignmentId) back("অর্ডারটি কুরিয়ারে বুক হয়ে গেছে — কুরিয়ারের প্যানেল থেকে COD বদলান");
  if (!Number.isFinite(amount) || amount < 0 || amount > o.total) back(`০ থেকে ${o.total} এর মধ্যে টাকা দিন`);
  const s = (k: string) => String(form.get(k) || "").trim().slice(0, 40) || null;
  const method = s("method"), trx = s("trx")?.toUpperCase() ?? null;
  await db.order.update({
    where: { id },
    data: {
      advancePaid: amount, advanceMethod: method, advanceTrx: trx,
      logs: { create: { message: amount ? `অগ্রিম ৳${amount} পাওয়া গেছে${method ? ` (${method}${trx ? `, TrxID ${trx}` : ""})` : ""}` : "অগ্রিমের হিসাব বাতিল করা হয়েছে", userName: u.name } },
    },
  });
  revalidatePath(`/admin/orders/${id}`);
  redirect(`/admin/orders/${id}?saved=1`);
}

export async function deleteOrder(form: FormData) {
  await requireAdmin("orders.delete");
  const id = String(form.get("id"));
  const o = await db.order.findUnique({ where: { id } });
  if (o && !INACTIVE.includes(o.status)) await changeStatus(id, "CANCELLED", "system"); // স্টক ফেরত
  await db.order.delete({ where: { id } });
  redirect("/admin/orders?deleted=1");
}

export async function blockFromOrder(form: FormData) {
  const u = await requireAdmin("blocklist.edit");
  const id = String(form.get("id"));
  const type = String(form.get("type")) === "IP" ? "IP" : "PHONE";
  const o = await db.order.findUnique({ where: { id } });
  if (!o) return;
  const value = type === "IP" ? o.ip : o.phone;
  if (!value) return;
  await db.blockedEntry.upsert({
    where: { type_value: { type, value } },
    create: { type, value, reason: `অর্ডার #${o.number} থেকে ব্লক` },
    update: {},
  });
  await db.orderLog.create({ data: { orderId: id, message: `${type === "IP" ? "IP" : "ফোন"} ব্লক করা হয়েছে: ${value}`, userName: u.name } });
  revalidatePath(`/admin/orders/${id}`);
}
