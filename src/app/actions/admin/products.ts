"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { moveStock, moveVariantStock, setStock, variantKey } from "@/lib/stock";
import { Prisma } from "@/generated/prisma/client";

const colorS = z.object({ id: z.string().optional(), name: z.string().min(1).max(60), nameEn: z.string().max(60).nullish(), hex: z.string().max(20).nullish(), swatch: z.string().max(300).nullish(), image: z.string().max(300).nullish() });
const sizeS = z.object({ id: z.string().optional(), name: z.string().min(1).max(30), priceDiff: z.number().int() });
const variantS = z.object({ c: z.number().int().min(-1), s: z.number().int().min(-1), stock: z.number().int().min(-1_000_000).max(1_000_000), orig: z.number().int().min(-1_000_000).max(1_000_000) });
const packS = z.object({ name: z.string().trim().min(1).max(60), nameEn: z.string().trim().max(60).nullish(), qty: z.number().int().min(1).max(50), price: z.number().int().min(0) });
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
  const u = await requireAdmin("products.edit");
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
  const variants = json(form, "variants", z.array(variantS).max(1600), []);
  const upsells = json(form, "upsells", z.array(upsellS).max(10), []).filter((u) => u.upsellId !== id);
  const packages = json(form, "packages", z.array(packS).max(8), []);
  const suggested = json(form, "suggested", z.array(z.string()).max(12), []).filter((s) => s !== id);
  const categoryId = str("categoryId");

  const data = {
    name, slug, price: price!,
    nameEn: str("nameEn")?.slice(0, 200) ?? null,
    unitEn: str("unitEn")?.slice(0, 40) ?? null,
    shortDescriptionEn: str("shortDescriptionEn"),
    descriptionEn: str("descriptionEn"),
    compareAtPrice: int("compareAtPrice"),
    sku: str("sku"),
    unit: str("unit")?.slice(0, 40) ?? null,
    points: Math.min(Math.max(int("points") || 0, 0), 100000),
    shortDescription: str("shortDescription"),
    description: str("description"),
    packages: packages.length ? packages : Prisma.DbNull,
    categoryId,
    active: form.get("active") === "on",
    featured: form.get("featured") === "on",
    trackStock: form.get("trackStock") === "on",
    variantStock: form.get("trackStock") === "on" && form.get("variantStock") === "on",
    costPrice: (() => { const v = int("costPrice"); return v == null || v < 0 ? null : v; })(),
    lowStockAlert: (() => { const v = int("lowStockAlert"); return v == null || v < 0 ? null : v; })(),
    allowBackorder: form.get("allowBackorder") === "on",
    videoUrl: str("videoUrl"),
    whatsappButton: form.get("whatsappButton") === "on",
    seoTitle: str("seoTitle"),
    seoDescription: str("seoDescription"),
    ogImage: str("ogImage"),
  };

  const pid = await db.$transaction(async (tx) => {
    let p;
    const stock = int("stock");
    if (id) {
      p = await tx.product.update({ where: { id }, data });
      // স্টক বদলালে পার্থক্যটা হিসাবের খাতায় যায়
      // শুধু ফর্মে হাতে বদলানো অংশটুকু যায় — ফর্ম খোলা অবস্থায় অর্ডার এলে সেই বিক্রি মুছে যায় না
      const orig = int("stockOrig");
      if (stock != null && orig != null && stock !== orig) await moveStock(tx, p.id, stock - orig, "EDIT", { userName: u.name });
    } else {
      // নতুন প্রোডাক্ট ক্যাটাগরির শেষে যাবে (ম্যানুয়াল সিরিয়াল নষ্ট হবে না)
      const last = await tx.product.findFirst({ where: { categoryId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
      p = await tx.product.create({ data: { ...data, sortOrder: (last?.sortOrder ?? -1) + 1 } });
      if (stock) await moveStock(tx, p.id, stock, "RESTOCK", { note: "শুরুর স্টক", userName: u.name });
    }
    await tx.productImage.deleteMany({ where: { productId: p.id } });
    if (images.length) await tx.productImage.createMany({ data: images.map((url, i) => ({ productId: p.id, url, sortOrder: i })) });

    await tx.productColor.deleteMany({ where: { productId: p.id, id: { notIn: colors.map((c) => c.id).filter(Boolean) as string[] } } });
    for (const [i, c] of colors.entries()) {
      const d = { name: c.name, nameEn: c.nameEn?.trim() || null, hex: c.hex || null, swatch: c.swatch || null, image: c.image || null, sortOrder: i };
      if (c.id) await tx.productColor.updateMany({ where: { id: c.id, productId: p.id }, data: d });
      else await tx.productColor.create({ data: { ...d, productId: p.id } });
    }
    await tx.productSize.deleteMany({ where: { productId: p.id, id: { notIn: sizes.map((s) => s.id).filter(Boolean) as string[] } } });
    for (const [i, s] of sizes.entries()) {
      const d = { name: s.name, priceDiff: s.priceDiff, sortOrder: i };
      if (s.id) await tx.productSize.updateMany({ where: { id: s.id, productId: p.id }, data: d });
      else await tx.productSize.create({ data: { ...d, productId: p.id } });
    }
    if (data.variantStock) await saveVariantStock(tx, p.id, variants, u.name);
    await tx.productUpsell.deleteMany({ where: { productId: p.id } });
    if (upsells.length) await tx.productUpsell.createMany({ data: upsells.map((u, i) => ({ ...u, productId: p.id, sortOrder: i })), skipDuplicates: true });
    await tx.productSuggestion.deleteMany({ where: { productId: p.id } });
    if (suggested.length) await tx.productSuggestion.createMany({ data: suggested.map((s, i) => ({ productId: p.id, suggestedId: s, sortOrder: i })), skipDuplicates: true });
    return p.id;
  });
  revalidatePath("/", "layout");
  redirect(`/admin/products/${pid}?saved=1`);
}

/**
 * কালার × সাইজের স্টক সেভ। ফর্ম থেকে আসে কালার/সাইজের ক্রম (index) আর আগের সংখ্যা (orig) —
 * শুধু হাতে বদলানো অংশটুকু যোগ/বিয়োগ হয়, তাই ফর্ম খোলা অবস্থায় অর্ডার এলে সেই বিক্রি মুছে যায় না।
 * শেষে প্রোডাক্টের মোট স্টক = সব ভ্যারিয়েন্টের যোগফল (পার্থক্যটা স্টকের খাতায় যায়)।
 */
async function saveVariantStock(tx: Prisma.TransactionClient, productId: string, rows: z.infer<typeof variantS>[], userName: string) {
  const [colors, sizes] = await Promise.all([
    tx.productColor.findMany({ where: { productId }, orderBy: { sortOrder: "asc" }, select: { id: true } }),
    tx.productSize.findMany({ where: { productId }, orderBy: { sortOrder: "asc" }, select: { id: true } }),
  ]);
  const colorIds = colors.length ? colors.map((c) => c.id) : [""];
  const sizeIds = sizes.length ? sizes.map((s) => s.id) : [""];
  const valid = new Set(colorIds.flatMap((c) => sizeIds.map((s) => variantKey(c, s))));
  for (const r of rows) {
    const colorId = r.c >= 0 ? colors[r.c]?.id : "";
    const sizeId = r.s >= 0 ? sizes[r.s]?.id : "";
    if (colorId == null || sizeId == null || !valid.has(variantKey(colorId, sizeId))) continue;
    await moveVariantStock(tx, productId, colorId, sizeId, r.stock - r.orig);
  }
  // মুছে ফেলা কালার/সাইজের স্টক বাদ
  const all = await tx.productVariant.findMany({ where: { productId }, select: { id: true, colorId: true, sizeId: true, stock: true } });
  const stale = all.filter((v) => !valid.has(variantKey(v.colorId, v.sizeId)));
  if (stale.length) await tx.productVariant.deleteMany({ where: { id: { in: stale.map((v) => v.id) } } });
  const total = all.filter((v) => valid.has(variantKey(v.colorId, v.sizeId))).reduce((t, v) => t + v.stock, 0);
  const cur = await tx.product.findUnique({ where: { id: productId }, select: { stock: true } });
  if (cur && cur.stock !== total) await moveStock(tx, productId, total - cur.stock, "EDIT", { note: "কালার/সাইজ অনুযায়ী স্টক", userName });
}

export async function deleteProduct(form: FormData) {
  await requireAdmin("products.edit");
  await db.product.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
}

export async function duplicateProduct(form: FormData) {
  const u = await requireAdmin("products.edit");
  const src = await db.product.findUnique({ where: { id: String(form.get("id")) }, include: { images: true, colors: true, sizes: true } });
  if (!src) return;
  const { id: _i, createdAt: _c, updatedAt: _u, images, colors, sizes, ...rest } = src;
  void _i; void _c; void _u;
  const p = await db.product.create({
    data: {
      ...rest, packages: src.packages ?? Prisma.DbNull, stock: 0, name: `${src.name} (কপি)`, slug: await uniqueSlug(`${src.slug}-copy`, "product"), active: false,
      images: { create: images.map(({ url, alt, sortOrder }) => ({ url, alt, sortOrder })) },
      colors: { create: colors.map(({ name, nameEn, hex, swatch, image, sortOrder }) => ({ name, nameEn, hex, swatch, image, sortOrder })) },
      sizes: { create: sizes.map(({ name, priceDiff, sortOrder }) => ({ name, priceDiff, sortOrder })) },
    },
  });
  if (src.stock) await db.$transaction((tx) => moveStock(tx, p.id, src.stock, "RESTOCK", { note: "কপি করার সময়ের স্টক", userName: u.name }));
  redirect(`/admin/products/${p.id}?saved=1`);
}

export async function quickStock(form: FormData) {
  const u = await requireAdmin("products.edit");
  const v = Math.round(Number(form.get("stock")) || 0);
  const id = String(form.get("id"));
  // কালার/সাইজ অনুযায়ী স্টক হলে মোট সংখ্যা এখান থেকে বদলায় না (প্রোডাক্ট পেজ থেকে)
  if ((await db.product.findUnique({ where: { id }, select: { variantStock: true } }))?.variantStock) return;
  await db.$transaction((tx) => setStock(tx, id, v, "ADJUST", { userName: u.name }));
  revalidatePath("/admin/products");
  revalidatePath("/admin/stock");
}

/** স্টক পেজ থেকে মাল আসা (+), নষ্ট/হারানো (-) বা সরাসরি গুনে সেট করা */
export async function adjustStock(form: FormData) {
  const u = await requireAdmin("products.edit");
  const id = String(form.get("id") || "");
  const mode = String(form.get("mode") || "in");
  const qty = Math.round(Number(form.get("qty")));
  const note = String(form.get("note") || "").trim() || null;
  const back = String(form.get("_back") || "/admin/stock");
  const safeBack = back.startsWith("/admin/stock") ? back : "/admin/stock";
  const sep = safeBack.includes("?") ? "&" : "?";
  if (!id || !Number.isFinite(qty) || qty < 0 || qty > 1_000_000 || (mode !== "set" && qty === 0))
    redirect(`${safeBack}${sep}error=${encodeURIComponent("সঠিক পরিমাণ দিন")}`);
  if ((await db.product.findUnique({ where: { id }, select: { variantStock: true } }))?.variantStock)
    redirect(`${safeBack}${sep}error=${encodeURIComponent("এই প্রোডাক্টের স্টক কালার/সাইজ অনুযায়ী — প্রোডাক্ট এডিট পেজ থেকে বদলান")}`);
  await db.$transaction(async (tx) => {
    if (mode === "set") await setStock(tx, id, qty, "ADJUST", { note: note || "গুনে ঠিক করা", userName: u.name });
    else if (mode === "out") await moveStock(tx, id, -qty, "ADJUST", { note: note || "নষ্ট/হারানো", userName: u.name });
    else await moveStock(tx, id, qty, "RESTOCK", { note, userName: u.name });
  });
  revalidatePath("/", "layout");
  redirect(`${safeBack}${sep}saved=1`);
}
