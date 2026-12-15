import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { cardSelect } from "@/lib/catalog";
import { videoEmbed } from "@/lib/format";
import { offerText } from "@/lib/pricing";
import ProductCard from "@/components/shop/ProductCard";
import ProductView from "@/components/shop/ProductView";
import ViewTracker from "@/components/shop/ViewTracker";

type Props = { params: Promise<{ slug: string }> };

const load = (slug: string) =>
  db.product.findUnique({
    where: { slug: decodeURIComponent(slug) },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      colors: { orderBy: { sortOrder: "asc" } },
      sizes: { orderBy: { sortOrder: "asc" } },
      upsells: {
        orderBy: { sortOrder: "asc" },
        include: {
          upsell: {
            include: {
              images: { orderBy: { sortOrder: "asc" }, take: 1 },
              colors: { orderBy: { sortOrder: "asc" } },
              sizes: { orderBy: { sortOrder: "asc" } },
            },
          },
        },
      },
      suggested: { orderBy: { sortOrder: "asc" }, include: { suggested: { select: { ...cardSelect, active: true } } } },
    },
  });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) return {};
  const img = p.ogImage || p.images[0]?.url;
  return {
    title: p.seoTitle || p.name,
    description: p.seoDescription || p.shortDescription || undefined,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.seoTitle || p.name, description: p.seoDescription || p.shortDescription || undefined, images: img ? [img] : undefined },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p || !p.active) notFound();
  const general = await getSetting("general");
  const video = videoEmbed(p.videoUrl);
  const suggested = p.suggested.map((s) => s.suggested).filter((s) => s.active);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    image: p.images.map((i) => i.url),
    description: p.shortDescription || undefined,
    sku: p.sku || undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "BDT",
      price: p.price,
      availability: !p.trackStock || p.stock > 0 || p.allowBackorder ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ViewTracker items={[{ id: p.id, name: p.name, price: p.price, quantity: 1 }]} name={p.name} />
      <ProductView
        product={{
          id: p.id, slug: p.slug, name: p.name, price: p.price, compareAtPrice: p.compareAtPrice,
          shortDescription: p.shortDescription, sku: p.sku, unit: p.unit, points: p.points,
          category: p.category ? { name: p.category.name, slug: p.category.slug } : null,
          images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
          colors: p.colors.map((c) => ({ id: c.id, name: c.name, hex: c.hex, swatch: c.swatch, image: c.image })),
          sizes: p.sizes.map((s) => ({ id: s.id, name: s.name, priceDiff: s.priceDiff })),
          inStock: !p.trackStock || p.allowBackorder || p.stock > 0,
          lowStock: p.trackStock && p.stock > 0 && p.stock <= 5 ? p.stock : null,
          whatsapp: p.whatsappButton ? general.whatsapp : null,
          upsells: p.upsells
            .filter((u) => u.upsell.active)
            .map((u) => ({
              id: u.upsell.id, slug: u.upsell.slug, name: u.upsell.name, price: u.upsell.price,
              image: u.upsell.images[0]?.url || null,
              offer: offerText(u.offerType, u.offerValue),
              colors: u.upsell.colors.map((c) => ({ id: c.id, name: c.name, image: c.image })),
              sizes: u.upsell.sizes.map((s) => ({ id: s.id, name: s.name, priceDiff: s.priceDiff })),
              inStock: !u.upsell.trackStock || u.upsell.allowBackorder || u.upsell.stock > 0,
            })),
        }}
      />

      <div className="mt-10 max-w-4xl">
        <div>
          {p.description && (
            <section className="card p-5">
              <h2 className="mb-3 text-xl font-bold">প্রোডাক্টের বিস্তারিত</h2>
              <div className="prose-content" dangerouslySetInnerHTML={{ __html: p.description }} />
            </section>
          )}
          {video && (
            <section className="card mt-6 p-5">
              <h2 className="mb-3 text-xl font-bold">ভিডিও</h2>
              <div className="aspect-video overflow-hidden rounded-lg bg-black">
                {video.kind === "iframe" ? (
                  <iframe src={video.src} className="h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" title={p.name} />
                ) : (
                  <video src={video.src} controls preload="metadata" className="h-full w-full" />
                )}
              </div>
            </section>
          )}
          {p.images.length > 1 && (
            <section className="card mt-6 p-5">
              <h2 className="mb-3 text-xl font-bold">ছবির গ্যালারি</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {p.images.map((i) => (
                  <a key={i.url} href={i.url} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={i.url} alt={i.alt || p.name} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {suggested.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-5 text-2xl font-bold">আপনার পছন্দ হতে পারে</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
            {suggested.map((s) => <ProductCard key={s.id} p={s} />)}
          </div>
        </section>
      )}
    </div>
  );
}
