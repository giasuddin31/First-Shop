import Link from "next/link";
import { db } from "@/lib/db";
import { cardSelect } from "@/lib/catalog";
import ProductCard from "./ProductCard";
import type { Prisma } from "@/generated/prisma/client";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";

export type ListingParams = { q?: string; min?: string; max?: string; sort?: string; cat?: string; page?: string };

const PER_PAGE = 40;

/** সার্চ + ফিল্টার (ক্যাটাগরি/দাম) সহ প্রোডাক্ট লিস্ট। ডিফল্ট ক্রম = অ্যাডমিনের ম্যানুয়াল সিরিয়াল */
export default async function ProductListing({ params, categoryId, categoryIds, basePath }: { params: ListingParams; categoryId?: string; categoryIds?: string[]; basePath: string }) {
  const lang = await getLang();
  const t = makeT(lang);
  const where: Prisma.ProductWhereInput = { active: true };
  const catSlug = params.cat;
  // ক্যাটাগরি পেজে সাব-ক্যাটাগরির প্রোডাক্টও আসে
  if (categoryId) where.categoryId = categoryIds?.length ? { in: categoryIds } : categoryId;
  else if (catSlug) where.category = { OR: [{ slug: catSlug }, { parent: { slug: catSlug } }] };
  // প্রতিটা শব্দ নাম, ইংরেজি নাম, কোড বা ক্যাটাগরির কোথাও থাকতে হবে ("তেল ৫" → সয়াবিন তেল ৫ লিটার)
  const words = (params.q || "").trim().slice(0, 80).split(/\s+/).filter(Boolean).slice(0, 6);
  if (words.length) {
    where.AND = words.map((w) => ({
      OR: [{ name: { contains: w } }, { nameEn: { contains: w } }, { sku: { contains: w } }, { unit: { contains: w } }, { category: { OR: [{ name: { contains: w } }, { nameEn: { contains: w } }] } }],
    }));
  }
  const min = Number(params.min) || 0;
  const max = Number(params.max) || 0;
  if (min || max) where.price = { ...(min ? { gte: min } : {}), ...(max ? { lte: max } : {}) };

  const count = await db.product.count({ where });
  const pages = Math.max(1, Math.ceil(count / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.page)) || 1));
  const href = (n: number) => {
    const { q, min, max, sort, cat } = params;
    const sp = new URLSearchParams(Object.entries({ q, min, max, sort, cat, page: n > 1 ? String(n) : undefined }).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1]));
    return sp.size ? `${basePath}?${sp}` : basePath;
  };
  // আশেপাশের পাতাগুলো + প্রথম ও শেষ
  const shownPages = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    params.sort === "price_asc" ? [{ price: "asc" }] :
    params.sort === "price_desc" ? [{ price: "desc" }] :
    params.sort === "new" ? [{ createdAt: "desc" }] :
    categoryId ? [{ sortOrder: "asc" }, { createdAt: "desc" }] :
    [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }];

  const [products, cats] = localize(lang, await Promise.all([
    db.product.findMany({ where, orderBy: [...orderBy, { id: "asc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE, select: cardSelect }),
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
      {pages > 1 && (
        <nav aria-label={t("পাতা")} className="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm">
          {page > 1 && <Link href={href(page - 1)} rel="prev" className="btn-outline py-2">← {t("আগের")}</Link>}
          {shownPages.map((n, i) => (
            <span key={n} className="flex items-center gap-2">
              {i > 0 && n - shownPages[i - 1] > 1 && <span className="text-gray-400">…</span>}
              <Link href={href(n)} aria-current={n === page ? "page" : undefined} className={`flex h-10 min-w-10 items-center justify-center rounded-lg border px-2 font-semibold ${n === page ? "border-brand bg-brand text-white" : "border-gray-300 bg-white hover:border-brand"}`}>{t.n(n)}</Link>
            </span>
          ))}
          {page < pages && <Link href={href(page + 1)} rel="next" className="btn-outline py-2">{t("পরের")} →</Link>}
        </nav>
      )}
      <p className="mt-3 text-center text-xs text-gray-500">{t("মোট {n}টি প্রোডাক্ট", { n: count })}</p>
    </div>
  );
}
