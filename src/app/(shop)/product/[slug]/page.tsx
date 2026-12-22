import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { suggestFor } from "@/lib/catalog";
import { parsePacks } from "@/lib/packs";
import { advanceFor } from "@/lib/advance";
import { videoEmbed } from "@/lib/format";
import { offerText } from "@/lib/pricing";
import ProductCard from "@/components/shop/ProductCard";
import ProductView from "@/components/shop/ProductView";
import ProductCarousel from "@/components/shop/ProductCarousel";
import Link from "next/link";
import { taka } from "@/lib/format";
import ViewTracker from "@/components/shop/ViewTracker";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";


type Props = { params: Promise<{ slug: string }> };

const load = (slug: string) =>
  db.product.findUnique({
    where: { slug: decodeURIComponent(slug) },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      colors: { orderBy: { sortOrder: "asc" } },
      sizes: { orderBy: { sortOrder: "asc" } },
      variants: { select: { colorId: true, sizeId: true, stock: true } },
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
    },
  });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = localize(await getLang(), await load(slug));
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
  const lang = await getLang();
  const t = makeT(lang);
  const p = localize(lang, await load(slug));
  if (!p || !p.active) notFound();
  const video = videoEmbed(p.videoUrl);
  const advance = await advanceFor(null, lang);
  const [general, zones, suggested] = localize(lang, await Promise.all([
    getSetting("general"),
    db.deliveryZone.findMany({ orderBy: { sortOrder: "asc" }, select: { name: true, charge: true } }),
    suggestFor([p.id]),
  ]));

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
          variantStock: p.trackStock && p.variantStock && !p.allowBackorder ? Object.fromEntries(p.variants.map((v) => [`${v.colorId}|${v.sizeId}`, v.stock])) : null,
          whatsapp: p.whatsappButton ? general.whatsapp : null,
          packs: parsePacks(p.packages),
          upsells: p.upsells
            .filter((u) => u.upsell.active)
            .map((u) => ({
              id: u.upsell.id, slug: u.upsell.slug, name: u.upsell.name, price: u.upsell.price,
              image: u.upsell.images[0]?.url || null,
              offer: offerText(u.offerType, u.offerValue, lang),
              colors: u.upsell.colors.map((c) => ({ id: c.id, name: c.name, image: c.image })),
              sizes: u.upsell.sizes.map((s) => ({ id: s.id, name: s.name, priceDiff: s.priceDiff })),
              inStock: !u.upsell.trackStock || u.upsell.allowBackorder || u.upsell.stock > 0,
            })),
        }}
      >
        <div className="mt-6 divide-y divide-gray-200 border-y border-gray-200">
          {p.description && (
            <Acc title={t("প্রোডাক্টের বিবরণ")} open>
              <div className="prose-content" dangerouslySetInnerHTML={{ __html: p.description }} />
            </Acc>
          )}
          <Acc title={t("ডেলিভারি ও চার্জ")} open={!p.description}>
            <ul className="space-y-1">
              {zones.map((z) => <li key={z.name} className="flex justify-between gap-3"><span>{t(z.name)}</span><b>{taka(z.charge)}</b></li>)}
            </ul>
            <p className="mt-2 text-gray-600">{t("সারা বাংলাদেশে ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে টাকা দিন। সাধারণত ঢাকায় ১-২ দিন, ঢাকার বাইরে ২-৪ দিনে পৌঁছায়।")}</p>
          </Acc>
          <Acc title={t("রিটার্ন ও সাধারণ প্রশ্ন")}>
            <dl className="space-y-3">
              <div><dt className="font-semibold">{t("কীভাবে অর্ডার করব?")}</dt><dd className="text-gray-600">{advance ? t("\"Order Now\" চাপুন, নাম-ঠিকানা-মোবাইল দিন, অগ্রিমটুকু পাঠান, ব্যস।") : t("\"Order Now\" চাপুন, নাম-ঠিকানা-মোবাইল দিন, ব্যস। কোনো অগ্রিম টাকা লাগে না।")}</dd></div>
              <div><dt className="font-semibold">{t("পণ্য পছন্দ না হলে?")}</dt><dd className="text-gray-600">{t("ডেলিভারির সময় দেখে নিন। সমস্যা থাকলে")} <Link href="/return-refund-policy" className="text-brand underline">{t("রিটার্ন ও রিফান্ড পলিসি")}</Link> {t("অনুযায়ী বদলে বা ফেরত দেওয়া যায়।")}</dd></div>
              {general.phone && <div><dt className="font-semibold">{t("আরও প্রশ্ন?")}</dt><dd className="text-gray-600">{t("কল করুন")} <a href={`tel:${general.phone}`} className="text-brand">{general.phone}</a>{general.whatsapp ? t(" অথবা WhatsApp-এ লিখুন") : ""}{t("।")}</dd></div>}
            </dl>
          </Acc>
        </div>
      </ProductView>

      {video && (
        <section className="mt-10 max-w-4xl">
          <h2 className="mb-3 text-xl font-bold">{t("ভিডিও")}</h2>
          <div className="aspect-video overflow-hidden rounded-2xl bg-black">
            {video.kind === "iframe" ? (
              <iframe src={video.src} className="h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" title={p.name} />
            ) : (
              <video src={video.src} controls preload="metadata" className="h-full w-full" />
            )}
          </div>
        </section>
      )}

      {suggested.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-6 text-center text-2xl font-bold sm:text-3xl">{t("সাজেস্টেড প্রোডাক্ট")}</h2>
          <ProductCarousel>
            {suggested.map((s) => <ProductCard key={s.id} p={s} />)}
          </ProductCarousel>
        </section>
      )}
    </div>
  );
}

/** খোলা-বন্ধ করা যায় এমন ঘর (+ / −) — জাভাস্ক্রিপ্ট ছাড়াই চলে */
function Acc({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group py-1">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span className="text-xl leading-none text-gray-500 group-open:hidden">+</span>
        <span className="hidden text-xl leading-none text-gray-500 group-open:inline">−</span>
      </summary>
      <div className="pb-4 text-sm leading-relaxed">{children}</div>
    </details>
  );
}
