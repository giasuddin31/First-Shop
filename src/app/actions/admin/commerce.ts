"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";

const s = (form: FormData, k: string) => String(form.get(k) || "").trim() || null;
const n = (form: FormData, k: string) => Math.max(0, Math.round(Number(form.get(k)) || 0));
const err = (path: string, m: string) => redirect(`${path}?error=${encodeURIComponent(m)}`);

// ── ব্লক লিস্ট ──
export async function addBlock(form: FormData) {
  await requireAdmin("blocklist.edit");
  const type = s(form, "type") === "IP" ? "IP" : "PHONE";
  let value = s(form, "value") || "";
  if (type === "PHONE") {
    const p = normalizePhone(value);
    if (!p) err("/admin/blocklist", "সঠিক মোবাইল নম্বর দিন");
    value = p!;
  } else if (!/^[0-9a-fA-F:.]{3,45}$/.test(value)) err("/admin/blocklist", "সঠিক IP দিন");
  await db.blockedEntry.upsert({ where: { type_value: { type, value } }, create: { type, value, reason: s(form, "reason") }, update: { reason: s(form, "reason") } });
  redirect("/admin/blocklist?saved=1");
}
export async function removeBlock(form: FormData) {
  await requireAdmin("blocklist.edit");
  await db.blockedEntry.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/admin/blocklist");
}

// ── কুপন ──
export async function saveCoupon(form: FormData) {
  await requireAdmin("coupons.edit");
  const id = s(form, "id");
  const code = (s(form, "code") || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!code) err("/admin/coupons", "কুপন কোড দিন");
  const type = (["PERCENT", "FIXED", "FREE_DELIVERY"].includes(String(form.get("type"))) ? form.get("type") : "PERCENT") as "PERCENT" | "FIXED" | "FREE_DELIVERY";
  const date = (k: string, end = false) => (s(form, k) ? new Date(`${s(form, k)}T${end ? "23:59:59" : "00:00:00"}+06:00`) : null);
  const data = {
    code, type, value: n(form, "value"), minOrder: n(form, "minOrder"),
    maxUses: s(form, "maxUses") ? n(form, "maxUses") : null,
    active: form.get("active") === "on", startsAt: date("startsAt"), endsAt: date("endsAt", true),
  };
  try {
    if (id) await db.coupon.update({ where: { id }, data });
    else await db.coupon.create({ data });
  } catch {
    err("/admin/coupons", "এই কোড আগে থেকেই আছে");
  }
  redirect("/admin/coupons?saved=1");
}
export async function toggleCoupon(form: FormData) {
  await requireAdmin("coupons.edit");
  const c = await db.coupon.findUnique({ where: { id: String(form.get("id")) } });
  if (c) await db.coupon.update({ where: { id: c.id }, data: { active: !c.active } });
  revalidatePath("/admin/coupons");
}
export async function deleteCoupon(form: FormData) {
  await requireAdmin("coupons.edit");
  await db.coupon.delete({ where: { id: String(form.get("id")) } });
  redirect("/admin/coupons?deleted=1");
}

// ── ডেলিভারি ──
export async function saveZone(form: FormData) {
  await requireAdmin("delivery.edit");
  const id = s(form, "id");
  const name = s(form, "name");
  if (!name) err("/admin/delivery", "জোনের নাম দিন");
  if (id) await db.deliveryZone.update({ where: { id }, data: { name: name!, charge: n(form, "charge") } });
  else await db.deliveryZone.create({ data: { name: name!, charge: n(form, "charge"), sortOrder: await db.deliveryZone.count() } });
  redirect("/admin/delivery?saved=1");
}
export async function deleteZone(form: FormData) {
  await requireAdmin("delivery.edit");
  await db.deliveryZone.delete({ where: { id: String(form.get("id")) } });
  redirect("/admin/delivery?deleted=1");
}
export async function addLocation(form: FormData) {
  await requireAdmin("delivery.edit");
  const name = s(form, "name");
  const zoneId = s(form, "zoneId");
  if (!name || !zoneId) err("/admin/delivery", "নাম ও জোন দিন");
  try {
    await db.deliveryLocation.create({ data: { name: name!, zoneId: zoneId!, sortOrder: 999 } });
  } catch {
    err("/admin/delivery", "এই নামে এলাকা আগে থেকেই আছে");
  }
  redirect("/admin/delivery?saved=1");
}
export async function updateLocation(form: FormData) {
  await requireAdmin("delivery.edit");
  const id = String(form.get("id"));
  if (form.get("delete") === "1") await db.deliveryLocation.delete({ where: { id } });
  else await db.deliveryLocation.update({ where: { id }, data: { zoneId: String(form.get("zoneId")), active: form.get("active") === "on" } });
  revalidatePath("/admin/delivery");
}
