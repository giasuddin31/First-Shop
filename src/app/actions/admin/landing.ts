"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { uniqueSlug } from "./products";

const STARTER = `<!DOCTYPE html>
<html><head><style>
.hero{padding:48px 16px;text-align:center;background:#194D34;color:#fff;font-family:inherit}
.hero h1{font-size:32px;margin:0 0 12px}
.hero a{display:inline-block;margin-top:16px;background:#f59e0b;color:#111;padding:12px 28px;border-radius:8px;font-weight:700;text-decoration:none}
.features{max-width:720px;margin:32px auto;padding:0 16px;line-height:1.8}
</style></head><body>
<section class="hero"><h1>আপনার অফারের শিরোনাম এখানে</h1><p>প্রোডাক্টের মূল সুবিধা এক লাইনে লিখুন</p><a href="#order">এখনই অর্ডার করুন</a></section>
<section class="features"><h2>কেন এই প্রোডাক্ট?</h2><ul><li>সুবিধা ১</li><li>সুবিধা ২</li><li>সুবিধা ৩</li></ul></section>
</body></html>`;

export async function createLanding(form: FormData) {
  await requireAdmin("landing.edit");
  const title = String(form.get("title") || "").trim() || "নতুন ল্যান্ডিং";
  const html = String(form.get("html") || "").trim() || STARTER;
  if (html.length > 2_000_000) redirect("/admin/landing?error=" + encodeURIComponent("HTML অনেক বড় (২MB-এর কম রাখুন)"));
  const lp = await db.landingPage.create({ data: { title, slug: await uniqueSlug(String(form.get("slug") || "") || title, "landingPage"), html } });
  redirect(`/admin/landing/${lp.id}?saved=1`);
}

const KEEP_REVISIONS = 30;

/** সেভের আগে আগের HTML ভার্সন হিসেবে রেখে দেওয়া — শেষ ৩০টা থাকে */
async function keepRevision(id: string, oldHtml: string, userName: string) {
  await db.landingRevision.create({ data: { landingPageId: id, html: oldHtml, userName } });
  const old = await db.landingRevision.findMany({ where: { landingPageId: id }, orderBy: { createdAt: "desc" }, skip: KEEP_REVISIONS, select: { id: true } });
  if (old.length) await db.landingRevision.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
}

export async function saveLandingHtml(id: string, html: string) {
  const u = await requireAdmin("landing.edit");
  if (html.length > 2_000_000) return { error: "HTML অনেক বড়" };
  const cur = await db.landingPage.findUnique({ where: { id }, select: { html: true } });
  if (!cur) return { error: "ল্যান্ডিং পেজ পাওয়া যায়নি" };
  if (cur.html !== html) await keepRevision(id, cur.html, u.name);
  const lp = await db.landingPage.update({ where: { id }, data: { html } });
  revalidatePath(`/lp/${lp.slug}`);
  return { ok: true };
}

/** আগের ভার্সনে ফেরত — এখনকারটাও ভার্সন হিসেবে থেকে যায়, তাই আবার ফেরা যায় */
export async function restoreLandingRevision(form: FormData) {
  const u = await requireAdmin("landing.edit");
  const rev = await db.landingRevision.findUnique({ where: { id: String(form.get("revisionId")) } });
  if (!rev) redirect("/admin/landing?error=" + encodeURIComponent("ভার্সন পাওয়া যায়নি"));
  const cur = await db.landingPage.findUnique({ where: { id: rev.landingPageId }, select: { html: true } });
  if (cur && cur.html !== rev.html) await keepRevision(rev.landingPageId, cur.html, u.name);
  const lp = await db.landingPage.update({ where: { id: rev.landingPageId }, data: { html: rev.html } });
  revalidatePath(`/lp/${lp.slug}`);
  redirect(`/admin/landing/${lp.id}?saved=1`);
}

export async function saveLandingSettings(form: FormData) {
  await requireAdmin("landing.edit");
  const id = String(form.get("id"));
  const s = (k: string) => String(form.get(k) || "").trim() || null;
  let products: { productId: string; preselected: boolean }[] = [];
  try {
    products = z.array(z.object({ productId: z.string(), preselected: z.boolean() })).max(30).parse(JSON.parse(String(form.get("products") || "[]")));
  } catch {}
  const lp = await db.landingPage.update({
    where: { id },
    data: {
      title: s("title") || "ল্যান্ডিং",
      slug: await uniqueSlug(s("slug") || s("title") || "landing", "landingPage", id),
      published: form.get("published") === "on",
      seoTitle: s("seoTitle"),
      seoDescription: s("seoDescription"),
      ogImage: s("ogImage"),
      checkoutTitle: s("checkoutTitle"),
      font: s("font"),
      advanceMode: ["ON", "OFF"].includes(String(form.get("advanceMode"))) ? String(form.get("advanceMode")) : "DEFAULT",
      products: { deleteMany: {}, create: products.map((p, i) => ({ ...p, sortOrder: i })) },
    },
  });
  revalidatePath(`/lp/${lp.slug}`);
  redirect(`/admin/landing/${id}?tab=settings&saved=1`);
}

export async function deleteLanding(form: FormData) {
  await requireAdmin("landing.edit");
  await db.landingPage.delete({ where: { id: String(form.get("id")) } });
  redirect("/admin/landing?deleted=1");
}

export async function duplicateLanding(form: FormData) {
  await requireAdmin("landing.edit");
  const src = await db.landingPage.findUnique({ where: { id: String(form.get("id")) }, include: { products: true } });
  if (!src) return;
  const lp = await db.landingPage.create({
    data: {
      title: `${src.title} (কপি)`, slug: await uniqueSlug(`${src.slug}-copy`, "landingPage"), html: src.html,
      seoTitle: src.seoTitle, seoDescription: src.seoDescription, ogImage: src.ogImage, checkoutTitle: src.checkoutTitle, font: src.font, advanceMode: src.advanceMode,
      products: { create: src.products.map(({ productId, sortOrder, preselected }) => ({ productId, sortOrder, preselected })) },
    },
  });
  redirect(`/admin/landing/${lp.id}?saved=1`);
}
