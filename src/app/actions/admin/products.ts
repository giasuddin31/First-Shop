"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";

const colorS = z.object({ id: z.string().optional(), name: z.string().min(1).max(60), hex: z.string().max(20).nullish(), swatch: z.string().max(300).nullish(), image: z.string().max(300).nullish() });
const sizeS = z.object({ id: z.string().optional(), name: z.string().min(1).max(30), priceDiff: z.number().int() });
const upsellS = z.object({ upsellId: z.string(), offerType: z.enum(["NONE", "FREE_DELIVERY", "PERCENT", "FIXED", "BUY2GET1"]), offerValue: z.number().int().min(0) });

function json<T>(form: FormData, key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const r = schema.safeParse(JSON.parse(String(form.get(key) || "null")));
    return r.success ? r.data : fallback;
  } catch {
    return fallback;
  }
}

export async function uniqueSlug(base: string, model: "product" | "category" | "landingPage", exceptId?: string) {
  let slug = slugify(base);
  for (let i = 2; ; i++) {
    const ex = await (db[model] as unknown as { findUnique: (a: object) => Promise<{ id: string } | null> }).findUnique({ where: { slug } });
    if (!ex || ex.id === exceptId) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

export async function saveProduct(form: FormData) {
  await requireAdmin("products.edit");
  const id = String(form.get("id") || "") || undefined;
  const str = (k: string) => String(form.get(k) || "").trim() || null;
  const int = (k: string) => (form.get(k) === "" || form.get(k) == null ? null : Math.round(Number(form.get(k))));
  const name = str("name");
  const price = int("price");
  if (!name || price == null || price < 0) redirect(`/admin/products/${id || "new"}?error=${encodeURIComponent("নাম ও দাম দিতে হবে")}`);

  const slug = await uniqueSlug(str("slug") || name, "product", id);
  const images = json(form, "images", z.array(z.string().max(300)).max(30), []);
  const colors = json(form, "colors", z.array(colorS).max(40), []);
  const sizes = json(form, "sizes", z.array(sizeS).max(40), []);
  const upsells = json(form, "upsells", z.array(upsellS).max(10), []).filter((u) => u.upsellId !== id);
  const suggested = json(form, "suggested", z.array(z.string()).max(12), []).filter((s) => s !== id);
  const categoryId = str("categoryId");

  const data = {
    name, slug, price: price!,
    compareAtPrice: int("compareAtPrice"),
    sku: str("sku"),
    unit: str("unit")?.slice(0, 40) ?? null,
    points: Math.min(Math.max(int("points") || 0, 0), 100000),
    shortDescription: str("shortDescription"),
    description: str("description"),
    categoryId,
    active: form.get("active") === "on",
    featured: form.get("featured") === "on",
    trackStock: form.get("trackStock") === "on",
    stock: int("stock") ?? 0,
    allowBackorder: form.get("allowBackorder") === "on",
    videoUrl: str("videoUrl"),
    whatsappButton: form.get("whatsappButton") === "on",
    seoTitle: str("seoTitle"),
    seoDescription: str("seoDescription"),
    ogImage: str("ogImage"),
  };

  const pid = await db.$transaction(async (tx) => {
    let p;
    if (id) p = await tx.product.update({ where: { id }, data });
    else {
      // নতুন প্রোডাক্ট ক্যাটাগরির শেষে যাবে (ম্যানুয়াল সিরিয়াল নষ্ট হবে না)
      const last = await tx.product.findFirst({ where: { categoryId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
      p = await tx.product.create({ data: { ...data, sortOrder: (last?.sortOrder ?? -1) + 1 } });
    }
    await tx.productImage.deleteMany({ where: { productId: p.id } });
    if (images.length) await tx.productImage.createMany({ data: images.map((url, i) => ({ productId: p.id, url, sortOrder: i })) });

    await tx.productColor.deleteMany({ where: { productId: p.id, id: { notIn: colors.map((c) => c.id).filter(Boolean) as string[] } } });
    for (const [i, c] of colors.entries()) {
      const d = { name: c.name, hex: c.hex || null, swatch: c.swatch || null, image: c.image || null, sortOrder: i };
      if (c.id) await tx.productColor.updateMany({ where: { id: c.id, productId: p.id }, data: d });
      else await tx.productColor.create({ data: { ...d, productId: p.id } });
    }
    await tx.productSize.deleteMany({ where: { productId: p.id, id: { notIn: sizes.map((s) => s.id).filter(Boolean) as string[] } } });
    for (const [i, s] of sizes.entries()) {
      const d = { name: s.name, priceDiff: s.priceDiff, sortOrder: i };
      if (s.id) await tx.productSize.updateMany({ where: { id: s.id, productId: p.id }, data: d });
      else await tx.productSize.create({ data: { ...d, productId: p.id } });
    }
    await tx.productUpsell.deleteMany({ where: { productId: p.id } });
    if (upsells.length) await tx.productUpsell.createMany({ data: upsells.map((u, i) => ({ ...u, productId: p.id, sortOrder: i })), skipDuplicates: true });
    await tx.productSuggestion.deleteMany({ where: { productId: p.id } });
    if (suggested.length) await tx.productSuggestion.createMany({ data: suggested.map((s, i) => ({ productId: p.id, suggestedId: s, sortOrder: i })), skipDuplicates: true });
    return p.id;
  });
  revalidatePath("/", "layout");
  redirect(`/admin/products/${pid}?saved=1`);
}

export async function deleteProduct(form: FormData) {
  await requireAdmin("products.edit");
  await db.product.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
}

export async function duplicateProduct(form: FormData) {
  await requireAdmin("products.edit");
  const src = await db.product.findUnique({ where: { id: String(form.get("id")) }, include: { images: true, colors: true, sizes: true } });
  if (!src) return;
  const { id: _i, createdAt: _c, updatedAt: _u, images, colors, sizes, ...rest } = src;
  void _i; void _c; void _u;
  const p = await db.product.create({
    data: {
      ...rest, name: `${src.name} (কপি)`, slug: await uniqueSlug(`${src.slug}-copy`, "product"), active: false,
      images: { create: images.map(({ url, alt, sortOrder }) => ({ url, alt, sortOrder })) },
      colors: { create: colors.map(({ name, hex, swatch, image, sortOrder }) => ({ name, hex, swatch, image, sortOrder })) },
      sizes: { create: sizes.map(({ name, priceDiff, sortOrder }) => ({ name, priceDiff, sortOrder })) },
    },
  });
  redirect(`/admin/products/${p.id}?saved=1`);
}

export async function quickStock(form: FormData) {
  await requireAdmin("products.edit");
  await db.product.update({ where: { id: String(form.get("id")) }, data: { stock: Math.round(Number(form.get("stock")) || 0) } });
  revalidatePath("/admin/products");
}
