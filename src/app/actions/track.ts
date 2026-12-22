"use server";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { codDue } from "@/lib/due";
import { rateLimit } from "@/lib/rate-limit";
import { clientInfo } from "@/lib/request";
import { getLang } from "@/lib/i18n/server";
import { makeT, pick } from "@/lib/i18n";

export type TrackResult = {
  error?: string;
  order?: { number: number; status: string; createdAt: string; courier: string | null; tracking: string | null; total: number; due: number; items: { name: string; quantity: number }[] };
};

/** লগইন ছাড়া অর্ডার ট্র্যাক — নম্বর আর মোবাইল দুটোই মিলতে হবে; নাম-ঠিকানা দেখানো হয় না */
export async function trackOrder(_prev: TrackResult, form: FormData): Promise<TrackResult> {
  const lang = await getLang();
  const t = makeT(lang);
  if (!rateLimit(`track:${(await clientInfo()).ip}`, 15, 600_000)) return { error: t("অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।") };
  const phone = normalizePhone(String(form.get("phone") || ""));
  const number = Number(String(form.get("number") || "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/\D/g, ""));
  if (!phone) return { error: t("সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)") };
  const o = number > 0 && number < 2e9
    ? await db.order.findFirst({ where: { number, phone }, include: { items: { include: { product: { select: { nameEn: true } } } } } })
    : null;
  if (!o) return { error: t("এই নম্বর ও মোবাইলে কোনো অর্ডার পাওয়া যায়নি। অর্ডার নম্বর আর যে মোবাইল দিয়ে অর্ডার করেছেন সেটা মিলিয়ে দেখুন।") };
  return {
    order: {
      number: o.number, status: o.status === "HOLD" ? "PENDING" : o.status, createdAt: o.createdAt.toISOString(),
      courier: o.courierName, tracking: o.trackingCode, total: o.total,
      due: ["CANCELLED", "RETURNED", "DELIVERED"].includes(o.status) ? 0 : codDue(o),
      items: o.items.map((i) => ({ name: pick(lang, i.name, i.product?.nameEn), quantity: i.quantity })),
    },
  };
}
