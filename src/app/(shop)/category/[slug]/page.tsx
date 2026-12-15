import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import ProductListing, { type ListingParams } from "@/components/shop/ProductListing";
import ViewTracker from "@/components/shop/ViewTracker";
import Link from "next/link";
import { WithSidebar } from "@/components/shop/CategorySidebar";
import { CategoryTiles } from "@/components/shop/HomeRows";
import { categoryTree, categoryWithDescendants } from "@/lib/catalog";
import { getSetting } from "@/lib/settings";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";


type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ListingParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = localize(await getLang(), await db.category.findUnique({ where: { slug: decodeURIComponent(slug) } }));
  if (!c) return {};
  return { title: c.seoTitle || c.name, description: c.seoDescription || c.description || undefined, alternates: { canonical: `/category/${c.slug}` } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const lang = await getLang();
  const t = makeT(lang);
  const c = localize(lang, await db.category.findUnique({
    where: { slug: decodeURIComponent(slug) },
    include: {
      parent: { select: { name: true, nameEn: true, slug: true } },
      children: { where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, nameEn: true, slug: true, icon: true, image: true } },
    },
  }));
  if (!c || !c.active) notFound();
  const [sp, ids, home, tree] = localize(lang, await Promise.all([searchParams, categoryWithDescendants(c.id), getSetting("home"), categoryTree()]));
  const body = (
    <div className="py-8">
      <ViewTracker items={[{ id: c.id, name: c.name, price: 0, quantity: 1 }]} name={c.name} />
      {c.parent && (
        <nav className="mb-1 text-sm text-gray-500">
          <Link href={`/category/${c.parent.slug}`} className="hover:text-brand">{c.parent.name}</Link> / {c.name}
        </nav>
      )}
      <h1 className="text-2xl font-bold">{c.name}</h1>
      {c.description && <p className="mt-2 text-gray-600">{c.description}</p>}
      {c.children.length > 0 && <div className="mt-5"><CategoryTiles cats={c.children.map((s) => (s.icon || s.image ? s : { ...s, icon: c.icon }))} title={t("সাব-ক্যাটাগরি")} /></div>}
      <div className="mt-6">
        <ProductListing params={sp} categoryId={c.id} categoryIds={ids} basePath={`/category/${c.slug}`} />
      </div>
    </div>
  );
  return home.categorySidebar ? <WithSidebar tree={tree}>{body}</WithSidebar> : <div className="mx-auto max-w-7xl px-4">{body}</div>;
}
