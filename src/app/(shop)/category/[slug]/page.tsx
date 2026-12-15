import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import ProductListing, { type ListingParams } from "@/components/shop/ProductListing";
import ViewTracker from "@/components/shop/ViewTracker";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ListingParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await db.category.findUnique({ where: { slug: decodeURIComponent(slug) } });
  if (!c) return {};
  return { title: c.seoTitle || c.name, description: c.seoDescription || c.description || undefined, alternates: { canonical: `/category/${c.slug}` } };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const c = await db.category.findUnique({ where: { slug: decodeURIComponent(slug) } });
  if (!c || !c.active) notFound();
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <ViewTracker items={[{ id: c.id, name: c.name, price: 0, quantity: 1 }]} name={c.name} />
      <h1 className="text-2xl font-bold">{c.name}</h1>
      {c.description && <p className="mt-2 text-gray-600">{c.description}</p>}
      <div className="mt-6">
        <ProductListing params={sp} categoryId={c.id} basePath={`/category/${c.slug}`} />
      </div>
    </div>
  );
}
