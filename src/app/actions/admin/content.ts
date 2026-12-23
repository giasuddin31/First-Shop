"use server";
import { randomUUID } from "node:crypto";
import { starterBannerRows } from "@/lib/default-banners";
import { getDraftBanners, getDraftReviews, saveBannersDraft, saveReviewsDraft } from "@/lib/draft";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";

const s = (form: FormData, k: string) => String(form.get(k) || "").trim() || null;

export async function savePage(form: FormData) {
  await requireAdmin("content.edit");
  const id = s(form, "id");
  const title = s(form, "title") || "পেজ";
  const data = { title, titleEn: s(form, "titleEn"), imageEn: s(form, "imageEn"), mobileImageEn: s(form, "mobileImageEn"), content: String(form.get("content") || ""), contentEn: String(form.get("contentEn") || "").trim() || null, showInFooter: form.get("showInFooter") === "on", seoDescription: s(form, "seoDescription") };
  let slug: string;
  if (id) slug = (await db.page.update({ where: { id }, data })).slug;
  else {
    slug = slugify(s(form, "slug") || title);
    if (["about", "shop", "cart", "checkout", "admin", "product", "category", "lp", "api", "uploads", "thank-you"].includes(slug) || (await db.page.findUnique({ where: { slug } }))) slug += "-" + Date.now().toString(36).slice(-4);
    await db.page.create({ data: { ...data, slug } });
  }
  revalidatePath("/", "layout");
  redirect(`/admin/pages/${slug}?saved=1`);
}

export async function deletePage(form: FormData) {
  await requireAdmin("content.edit");
  const slug = String(form.get("slug"));
  if (slug !== "about") await db.page.delete({ where: { slug } });
  revalidatePath("/", "layout");
  redirect("/admin/pages?deleted=1");
}

/** ডাটাবেসের ছোট ঘরে ১৯১ অক্ষর ধরে — বেশি হলে "আপডেট" আটকে যেত, তাই খসড়াতেই কেটে রাখা */
const short = (form: FormData, k: string) => s(form, k)?.slice(0, 191) ?? null;

/** ব্যানার/রিভিউর সব বদল খসড়ায় যায় — "হোমপেজে আপডেট করুন" চাপলে সাইটে আসে (src/lib/draft.ts) */
function draftSaved(pending: boolean, hash = ""): never {
  revalidatePath("/admin", "layout");
  redirect(`/admin/content?${pending ? `draft=${Date.now().toString(36)}` : "saved=1"}${hash}`);
}

/** একই id থাকলে বদলায়, না থাকলে শেষে যোগ করে */
const put = <T extends { id: string }>(list: T[], row: T) => (list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [...list, row]);

/** ids-এর ক্রমে সাজায়; ids-এ নেই এমন সারি শেষে থাকে */
const inOrder = <T extends { id: string }>(list: T[], ids: string[]) => {
  const at = (id: string) => (ids.includes(id) ? ids.indexOf(id) : ids.length);
  return [...list].sort((a, b) => at(a.id) - at(b.id));
};

export async function saveBanner(form: FormData) {
  await requireAdmin("content.edit");
  const image = s(form, "image");
  if (!image) redirect("/admin/content?error=" + encodeURIComponent("ব্যানারের ছবি দিন"));
  const row = { id: s(form, "id") ?? randomUUID(), image, mobileImage: s(form, "mobileImage"), title: short(form, "title"), subtitle: s(form, "subtitle"), link: s(form, "link"), buttonText: short(form, "buttonText"), titleEn: short(form, "titleEn"), imageEn: s(form, "imageEn"), mobileImageEn: s(form, "mobileImageEn"), subtitleEn: s(form, "subtitleEn"), buttonTextEn: short(form, "buttonTextEn"), placement: s(form, "placement") === "card" ? "card" : "hero", overlay: form.get("overlay") === "on", active: form.get("active") === "on" };
  draftSaved(await saveBannersDraft(put(await getDraftBanners(), row)));
}

/** নিত্য সংসারের শুরুর স্লাইডার ব্যানার — যেগুলো নেই শুধু সেগুলো যোগ হয় */
export async function addStarterBannersAction() {
  await requireAdmin("content.edit");
  const list = await getDraftBanners();
  const missing = starterBannerRows()
    .filter((r) => !list.some((b) => b.image === r.image))
    .map((r) => ({ id: randomUUID(), titleEn: null, subtitle: null, subtitleEn: null, imageEn: null, mobileImageEn: null, buttonText: null, buttonTextEn: null, active: true, ...r }));
  if (missing.length) await saveBannersDraft([...list, ...missing]);
  revalidatePath("/admin", "layout");
  redirect(`/admin/content?banners=${missing.length}`);
}

export async function deleteBanner(form: FormData) {
  await requireAdmin("content.edit");
  const id = String(form.get("id"));
  draftSaved(await saveBannersDraft((await getDraftBanners()).filter((b) => b.id !== id)));
}

export async function reorderBanners(ids: string[]) {
  await requireAdmin("content.edit");
  await saveBannersDraft(inOrder(await getDraftBanners(), ids));
  revalidatePath("/admin", "layout");
}

export async function saveReview(form: FormData) {
  await requireAdmin("content.edit");
  const row = {
    id: s(form, "id") ?? randomUUID(),
    name: short(form, "name") || "কাস্টমার", text: s(form, "text") || "", rating: Math.min(5, Math.max(1, Number(form.get("rating")) || 5)),
    image: s(form, "image"), productId: s(form, "productId"), active: form.get("active") === "on", showHome: form.get("showHome") === "on",
  };
  draftSaved(await saveReviewsDraft(put(await getDraftReviews(), row)), "#reviews");
}

export async function deleteReview(form: FormData) {
  await requireAdmin("content.edit");
  const id = String(form.get("id"));
  draftSaved(await saveReviewsDraft((await getDraftReviews()).filter((r) => r.id !== id)), "#reviews");
}

export async function reorderReviews(ids: string[]) {
  await requireAdmin("content.edit");
  await saveReviewsDraft(inOrder(await getDraftReviews(), ids));
  revalidatePath("/admin", "layout");
}
