"use server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { saveSetting } from "@/lib/settings";
import { syncFacebookAds } from "@/lib/ads";
import { dhakaDate } from "@/lib/sales-report";

const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const back = (form: FormData, fallback: string) => {
  const b = String(form.get("_back") || fallback);
  return b.startsWith("/admin") ? b : fallback;
};
const withMsg = (url: string, k: string, v: string) => `${url}${url.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}`;

// ───────────── অন্যান্য খরচ ─────────────
export async function addExpense(form: FormData) {
  const u = await requireAdmin("profit.view");
  const date = String(form.get("date") || "");
  const amount = Math.round(Number(form.get("amount")) || 0);
  const category = String(form.get("category") || "অন্যান্য").trim().slice(0, 100) || "অন্যান্য";
  const to = back(form, "/admin/profit");
  if (!isDay(date) || amount <= 0) redirect(withMsg(to, "error", "তারিখ ও টাকার পরিমাণ দিন"));
  await db.expense.create({ data: { date, amount, category, note: String(form.get("note") || "").trim().slice(0, 500) || null, userName: u.name } });
  revalidatePath("/admin");
  redirect(withMsg(to, "saved", "1"));
}

export async function deleteExpense(form: FormData) {
  await requireAdmin("profit.view");
  await db.expense.delete({ where: { id: String(form.get("id")) } }).catch(() => null);
  redirect(withMsg(back(form, "/admin/profit"), "deleted", "1"));
}

// ───────────── অ্যাড খরচ ─────────────
/** হাতে অ্যাড খরচ লেখা (TikTok/Google বা টোকেন ছাড়া Facebook) */
export async function addManualAdSpend(form: FormData) {
  await requireAdmin("profit.view");
  const date = String(form.get("date") || "");
  const spend = Number(form.get("spend")) || 0;
  const currency = form.get("currency") === "BDT" ? "BDT" : "USD";
  const platform = ["facebook", "tiktok", "google", "other"].includes(String(form.get("platform"))) ? String(form.get("platform")) : "other";
  const to = back(form, "/admin/ads");
  if (!isDay(date) || spend <= 0) redirect(withMsg(to, "error", "তারিখ ও খরচ দিন"));
  await db.adSpend.create({
    data: {
      date, platform, accountId: "manual", campaignId: `manual-${crypto.randomBytes(6).toString("hex")}`,
      campaignName: String(form.get("note") || "").trim().slice(0, 190) || `${platform} (হাতে লেখা)`,
      currency, spend, source: "manual",
    },
  });
  redirect(withMsg(to, "saved", "1"));
}

export async function deleteAdSpend(form: FormData) {
  await requireAdmin("profit.view");
  await db.adSpend.delete({ where: { id: String(form.get("id")) } }).catch(() => null);
  redirect(withMsg(back(form, "/admin/ads"), "deleted", "1"));
}

export async function syncAdsNow(form: FormData) {
  await requireAdmin("ads.manage");
  const days = Math.min(90, Math.max(1, Number(form.get("days")) || 7));
  const to = dhakaDate(new Date());
  const from = dhakaDate(new Date(Date.now() - (days - 1) * 864e5));
  let msg = "";
  try {
    const r = await syncFacebookAds(from, to);
    msg = `${r.accounts}টি অ্যাকাউন্ট থেকে ${r.rows}টি দিনের-ক্যাম্পেইন খরচ আনা হয়েছে (${from} — ${to})`;
  } catch (e) {
    redirect(withMsg("/admin/ads", "error", `সিঙ্ক ব্যর্থ: ${(e as Error).message}`));
  }
  revalidatePath("/admin");
  redirect(withMsg("/admin/ads", "error", msg));
}

/** কোন ক্যাম্পেইনের খরচ এই ওয়েবসাইটের লাভে ধরা হবে — টিক না থাকলে বাদ */
export async function saveCampaignSelection(form: FormData) {
  await requireAdmin("ads.manage");
  const all = form.getAll("all").map(String);
  const keep = new Set(form.getAll("keep").map(String));
  await saveSetting("ads", { excludedCampaigns: all.filter((id) => !keep.has(id)).slice(0, 2000) });
  revalidatePath("/admin");
  redirect("/admin/ads?saved=1");
}

// ───────────── অর্ডারের আসল কুরিয়ার চার্জ ─────────────
export async function setCourierCharge(form: FormData) {
  const u = await requireAdmin("orders.edit");
  const id = String(form.get("id"));
  const raw = String(form.get("courierCharge") ?? "").trim();
  const v = raw === "" ? null : Math.max(0, Math.round(Number(raw) || 0));
  await db.order.update({ where: { id }, data: { courierCharge: v, logs: { create: { message: `কুরিয়ার চার্জ: ${v ?? "আনুমানিক"}`, userName: u.name } } } });
  redirect(`/admin/orders/${id}?saved=1`);
}
