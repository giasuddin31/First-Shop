"use server";
import crypto from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { saveSetting } from "@/lib/settings";
import { importWooOrders, importWooProducts, pushOrderToSheet } from "@/lib/integrations";

const msg = (m: string) => redirect(`/admin/integrations?error=${encodeURIComponent(m)}`);

export async function testSheet() {
  await requireAdmin("integrations.manage");
  const o = await db.order.findFirst({ orderBy: { createdAt: "desc" }, include: { items: true } });
  if (!o) msg("টেস্টের জন্য অন্তত একটা অর্ডার লাগবে");
  let ok = false;
  try {
    ok = await pushOrderToSheet(o!, true);
  } catch (e) {
    msg(`পাঠানো যায়নি: ${(e as Error).message}`);
  }
  msg(ok ? `✓ অর্ডার #${o!.number} Google Sheet-এ পাঠানো হয়েছে — শিট খুলে দেখুন` : "পাঠানো যায়নি — Web App URL ঠিক আছে কিনা দেখুন (https://script.google.com/... দিয়ে শুরু)");
}

export async function runWooProducts() {
  const u = await requireAdmin("integrations.manage");
  let text = "";
  try {
    const r = await importWooProducts(u.name);
    text = `✓ ${r.total}টি প্রোডাক্ট পাওয়া গেছে: ${r.created}টি নতুন, ${r.updated}টি আপডেট, ${r.imagesSaved}টি ছবি${r.errors.length ? `, ${r.errors.length}টি ভুল` : ""}`;
  } catch (e) {
    text = `ইমপোর্ট ব্যর্থ: ${(e as Error).message}`;
  }
  msg(text);
}

export async function runWooOrders() {
  await requireAdmin("integrations.manage");
  let text = "";
  try {
    const r = await importWooOrders();
    text = `✓ ${r.created}টি অর্ডার ইমপোর্ট হয়েছে${r.skipped ? `, ${r.skipped}টি আগেই ছিল` : ""}`;
  } catch (e) {
    text = `ইমপোর্ট ব্যর্থ: ${(e as Error).message}`;
  }
  msg(text);
}

export async function newCronSecret() {
  await requireAdmin("integrations.manage");
  await saveSetting("integrations", { cronSecret: crypto.randomBytes(24).toString("base64url") });
  redirect("/admin/integrations?saved=1");
}
