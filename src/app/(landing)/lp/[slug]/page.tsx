import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { deliveryLocations } from "@/lib/locations";
import { splitLandingHtml } from "@/lib/landing-html";
import { currentAdmin } from "@/lib/auth";
import LandingCheckout from "@/components/shop/LandingCheckout";
import { CustomCode } from "@/components/shop/TrackingClient";
import ViewTracker from "@/components/shop/ViewTracker";
import LandingWidgets from "@/components/shop/LandingWidgets";
import { landingFontCss } from "@/lib/landing-sections";
import { SocialIcon, waLink } from "@/components/shop/SocialIcon";
import { onlinePaymentEnabled } from "@/lib/sslcommerz";

type Props = { params: Promise<{ slug: string }> };

const load = (slug: string) =>
  db.landingPage.findUnique({
    where: { slug: decodeURIComponent(slug) },
    include: {
      products: {
        orderBy: { sortOrder: "asc" },
        include: {
          product: {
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
  const lp = await load(slug);
  if (!lp) return {};
  return {
    title: { absolute: lp.seoTitle || lp.title },
    description: lp.seoDescription || undefined,
    openGraph: { images: lp.ogImage ? [lp.ogImage] : undefined },
  };
}

export default async function LandingPage({ params }: Props) {
  const { slug } = await params;
  const lp = await load(slug);
  if (!lp) notFound();
  // ড্রাফট ল্যান্ডিং শুধু লগইন করা অ্যাডমিন দেখতে পারবে (প্রিভিউ)
  if (!lp.published && !(await currentAdmin())) notFound();

  const [locations, { checkout, general, footer }] = await Promise.all([deliveryLocations(), getSettings("checkout", "general", "footer")]);
  const { styles, body, scripts } = splitLandingHtml(lp.html);
  const products = lp.products
    .filter((x) => x.product.active)
    .map((x) => ({
      id: x.product.id, slug: x.product.slug, name: x.product.name, price: x.product.price, compareAtPrice: x.product.compareAtPrice,
      image: x.product.images[0]?.url || null,
      colors: x.product.colors.map((c) => ({ id: c.id, name: c.name, image: c.image, hex: c.hex, swatch: c.swatch })),
      sizes: x.product.sizes.map((s) => ({ id: s.id, name: s.name, priceDiff: s.priceDiff })),
      inStock: !x.product.trackStock || x.product.allowBackorder || x.product.stock > 0,
      preselected: x.preselected,
    }));

  return (
    <>
      {!lp.published && <div className="bg-amber-400 p-2 text-center text-sm font-semibold">প্রিভিউ — এই ল্যান্ডিং পেজ এখনো পাবলিশ করা হয়নি</div>}
      <ViewTracker items={products.map((p) => ({ id: p.id, name: p.name, price: p.price, quantity: 1 }))} name={lp.title} />
      <div className="landing-content" dangerouslySetInnerHTML={{ __html: landingFontCss(lp.font) + styles + body }} />
      <LandingWidgets slug={lp.slug} />
      {scripts && <CustomCode html={scripts} target="body" />}
      <section id="order" className="landing-checkout scroll-mt-4 bg-gray-50 px-4 py-10 font-sans text-gray-900">
        <div className="mx-auto max-w-6xl">
          <LandingCheckout
            products={products}
            locations={locations}
            texts={{ ...checkout, title: lp.checkoutTitle || checkout.title, online: await onlinePaymentEnabled() }}
            landingSlug={lp.slug}
          />
        </div>
      </section>
      <footer className="bg-gray-900 px-4 py-6 text-center text-sm text-gray-400">
        <div>{general.siteName} · {general.phone}</div>
        <div className="mt-1">{footer.copyright}</div>
      </footer>
      {general.whatsapp && (
        <a href={waLink(general.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
          className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg">
          <SocialIcon name="whatsapp" size={30} color="#fff" />
        </a>
      )}
    </>
  );
}
