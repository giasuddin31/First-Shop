"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { normalizePhone, STATUS_LABEL } from "@/lib/format";
import type { OrderStatus } from "@/generated/prisma/client";
import { changeStatus } from "@/lib/orders";

const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];
const INACTIVE: OrderStatus[] = ["CANCELLED", "RETURNED"];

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
