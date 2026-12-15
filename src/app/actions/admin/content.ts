"use server";
import { addStarterBanners } from "@/lib/default-banners";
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

export async function saveBanner(form: FormData) {
  await requireAdmin("content.edit");
  const id = s(form, "id");
  const image = s(form, "image");
  if (!image) redirect("/admin/content?error=" + encodeURIComponent("ব্যানারের ছবি দিন"));
  const data = { image: image!, mobileImage: s(form, "mobileImage"), title: s(form, "title"), subtitle: s(form, "subtitle"), link: s(form, "link"), buttonText: s(form, "buttonText"), titleEn: s(form, "titleEn"), imageEn: s(form, "imageEn"), mobileImageEn: s(form, "mobileImageEn"), subtitleEn: s(form, "subtitleEn"), buttonTextEn: s(form, "buttonTextEn"), placement: s(form, "placement") === "card" ? "card" : "hero", overlay: form.get("overlay") === "on", active: form.get("active") === "on" };
  if (id) await db.banner.update({ where: { id }, data });
  else await db.banner.create({ data: { ...data, sortOrder: await db.banner.count() } });
  revalidatePath("/");
  redirect("/admin/content?saved=1");
}

/** নিত্য সংসারের ১০টা শুরুর স্লাইডার ব্যানার — যেগুলো নেই শুধু সেগুলো যোগ হয় */
export async function addStarterBannersAction() {
  await requireAdmin("content.edit");
  const n = await addStarterBanners(db);
  revalidatePath("/");
  redirect(`/admin/content?banners=${n}`);
}

export async function deleteBanner(form: FormData) {
  await requireAdmin("content.edit");
  await db.banner.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/");
  redirect("/admin/content?deleted=1");
}

export async function reorderBanners(ids: string[]) {
  await requireAdmin("content.edit");
  await db.$transaction(ids.map((id, i) => db.banner.update({ where: { id }, data: { sortOrder: i } })));
  revalidatePath("/");
}

export async function saveReview(form: FormData) {
  await requireAdmin("content.edit");
  const id = s(form, "id");
  const data = {
    name: s(form, "name") || "কাস্টমার", text: s(form, "text") || "", rating: Math.min(5, Math.max(1, Number(form.get("rating")) || 5)),
    image: s(form, "image"), productId: s(form, "productId"), active: form.get("active") === "on", showHome: form.get("showHome") === "on",
  };
  if (id) await db.review.update({ where: { id }, data });
  else await db.review.create({ data: { ...data, sortOrder: await db.review.count() } });
  revalidatePath("/");
  redirect("/admin/content?saved=1#reviews");
}

export async function deleteReview(form: FormData) {
  await requireAdmin("content.edit");
  await db.review.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/");
  redirect("/admin/content?deleted=1#reviews");
}

export async function reorderReviews(ids: string[]) {
  await requireAdmin("content.edit");
  await db.$transaction(ids.map((id, i) => db.review.update({ where: { id }, data: { sortOrder: i } })));
  revalidatePath("/");
}
