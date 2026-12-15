import Link from "next/link";
import { db } from "@/lib/db";
import { cardSelect } from "@/lib/catalog";
import ProductCard from "./ProductCard";
import type { Prisma } from "@/generated/prisma/client";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";

export type ListingParams = { q?: string; min?: string; max?: string; sort?: string; cat?: string };

/** সার্চ + ফিল্টার (ক্যাটাগরি/দাম) সহ প্রোডাক্ট লিস্ট। ডিফল্ট ক্রম = অ্যাডমিনের ম্যানুয়াল সিরিয়াল */
export default async function ProductListing({ params, categoryId, categoryIds, basePath }: { params: ListingParams; categoryId?: string; categoryIds?: string[]; basePath: string }) {
  const lang = await getLang();
  const t = makeT(lang);
  const where: Prisma.ProductWhereInput = { active: true };
  const catSlug = params.cat;
  // ক্যাটাগরি পেজে সাব-ক্যাটাগরির প্রোডাক্টও আসে
  if (categoryId) where.categoryId = categoryIds?.length ? { in: categoryIds } : categoryId;
  else if (catSlug) where.category = { OR: [{ slug: catSlug }, { parent: { slug: catSlug } }] };
  if (params.q) where.OR = [{ name: { contains: params.q, mode: "insensitive" } }, { nameEn: { contains: params.q, mode: "insensitive" } }, { sku: { contains: params.q, mode: "insensitive" } }];
  const min = Number(params.min) || 0;
  const max = Number(params.max) || 0;
  if (min || max) where.price = { ...(min ? { gte: min } : {}), ...(max ? { lte: max } : {}) };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    params.sort === "price_asc" ? [{ price: "asc" }] :
    params.sort === "price_desc" ? [{ price: "desc" }] :
    params.sort === "new" ? [{ createdAt: "desc" }] :
    categoryId ? [{ sortOrder: "asc" }, { createdAt: "desc" }] :
    [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }];

  const [products, cats] = localize(lang, await Promise.all([
    db.product.findMany({ where, orderBy, take: 120, select: cardSelect }),
    categoryId ? Promise.resolve([]) : db.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, nameEn: true, parentId: true, id: true } }),
  ]));

  return (
    <div>
      <form action={basePath} className="card mb-6 grid grid-cols-2 gap-3 p-3 sm:grid-cols-6">
        <input name="q" defaultValue={params.q} placeholder={t("প্রোডাক্ট খুঁজুন...")} className="input col-span-2" />
        {!categoryId && (
          <select name="cat" defaultValue={catSlug || ""} className="input">
            <option value="">{t("সব ক্যাটাগরি")}</option>
            {cats.filter((c) => !c.parentId).flatMap((c) => [c, ...cats.filter((k) => k.parentId === c.id)]).map((c) => <option key={c.slug} value={c.slug}>{c.parentId ? "— " : ""}{c.name}</option>)}
          </select>
        )}
        <input name="min" type="number" min={0} defaultValue={params.min} placeholder={t("সর্বনিম্ন ৳")} className="input" />
        <input name="max" type="number" min={0} defaultValue={params.max} placeholder={t("সর্বোচ্চ ৳")} className="input" />
        <select name="sort" defaultValue={params.sort || ""} className="input">
          <option value="">{t("ডিফল্ট ক্রম")}</option>
          <option value="new">{t("নতুন আগে")}</option>
          <option value="price_asc">{t("দাম: কম → বেশি")}</option>
          <option value="price_desc">{t("দাম: বেশি → কম")}</option>
        </select>
        <div className="col-span-2 flex gap-2 sm:col-span-6 sm:justify-end">
          <Link href={basePath} className="btn-outline text-sm">{t("রিসেট")}</Link>
          <button className="btn-primary text-sm">{t("ফিল্টার")}</button>
        </div>
      </form>
      {products.length === 0 ? (
        <p className="py-12 text-center text-gray-500">{t("কোনো প্রোডাক্ট পাওয়া যায়নি।")}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
