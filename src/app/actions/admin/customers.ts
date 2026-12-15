"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { grantRewards } from "@/lib/points";

/** হাতে পয়েন্ট যোগ/বিয়োগ (যেমন ফোনে অর্ডার বা বিশেষ বোনাস) */
export async function adjustPoints(form: FormData) {
  const u = await requireAdmin("customers.points");
  const id = String(form.get("id"));
  const delta = Math.trunc(Number(form.get("delta")));
  const reason = String(form.get("reason") || "").trim().slice(0, 120) || "অ্যাডমিন সমন্বয়";
  if (!delta || Math.abs(delta) > 100000) redirect(`/admin/customers/${id}?error=` + encodeURIComponent("সঠিক পয়েন্ট দিন (যেমন 50 বা -20)"));
  await db.$transaction(async (tx) => {
    await tx.customer.update({ where: { id }, data: { points: { increment: delta }, ...(delta > 0 ? { pointsEarned: { increment: delta } } : {}) } });
    await tx.pointLog.create({ data: { customerId: id, delta, reason: `${reason} (${u.name})` } });
    if (delta > 0) await grantRewards(tx, id);
  });
  revalidatePath(`/admin/customers/${id}`);
  redirect(`/admin/customers/${id}?saved=1`);
}

/** গিফট দেওয়া হয়েছে / বাকি */
export async function setRewardStatus(form: FormData) {
  await requireAdmin("customers.points");
  const id = String(form.get("id"));
  const given = form.get("given") === "1";
  const r = await db.customerReward.update({
    where: { id },
    data: { status: given ? "GIVEN" : "PENDING", givenAt: given ? new Date() : null, note: String(form.get("note") || "").trim().slice(0, 200) || undefined },
  });
  const back = String(form.get("_back") || "");
  revalidatePath("/admin/customers");
  redirect(back.startsWith("/admin/") ? back : `/admin/customers/${r.customerId}?saved=1`);
}
