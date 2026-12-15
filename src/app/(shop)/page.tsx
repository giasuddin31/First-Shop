import Link from "next/link";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { cardSelect, navCategories } from "@/lib/catalog";
import ProductCard from "@/components/shop/ProductCard";
import HeroSlider from "@/components/shop/HeroSlider";
import { BadgeCheck, Truck, RotateCcw, Wallet, Star } from "lucide-react";

const TRUST_ICONS = [Wallet, Truck, RotateCcw, BadgeCheck];

export default async function Home() {
  const [home, banners, cats, products, reviews] = await Promise.all([
    getSetting("home"),
    db.banner.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    navCategories(),
    db.product.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      take: 16,
      select: cardSelect,
    }),
    db.review.findMany({ where: { active: true, showHome: true }, orderBy: { sortOrder: "asc" }, take: 9 }),
  ]);

  return (
    <div>
      {banners.length > 0 ? (
        <HeroSlider banners={banners} />
      ) : (
        <section className="bg-gradient-to-br from-brand to-brand-dark text-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:py-24">
            <h1 className="max-w-2xl text-3xl font-bold sm:text-5xl">মানসম্মত পণ্য, ঘরে বসে ক্যাশ অন ডেলিভারি</h1>
            <p className="mt-4 max-w-xl text-white/80">পছন্দের প্রোডাক্ট অর্ডার করুন — হাতে পেয়ে টাকা দিন।</p>
            <Link href="/shop" className="mt-8 inline-flex rounded-lg bg-white px-6 py-3 font-semibold text-brand">এখনই কিনুন</Link>
          </div>
        </section>
      )}

      {home.showCategories && cats.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12">
          <h2 className="mb-6 text-2xl font-bold">ক্যাটাগরি</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {cats.map((c) => (
              <Link key={c.id} href={`/category/${c.slug}`} className="card group flex flex-col items-center gap-2 p-3 text-center hover:border-brand">
                <div className="aspect-square w-full overflow-hidden rounded-lg bg-gray-100">
                  {c.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
                  )}
                </div>
                <span className="text-sm font-medium group-hover:text-brand">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {home.showFeatured && (
        <section className="mx-auto max-w-7xl px-4 pt-12">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-2xl font-bold">{home.featuredTitle}</h2>
            <Link href="/shop" className="text-sm font-medium text-brand">সব দেখুন →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
          {products.length === 0 && <p className="text-gray-500">এখনো কোনো প্রোডাক্ট যোগ করা হয়নি।</p>}
        </section>
      )}

      {home.showTrust && (
        <section className="mx-auto max-w-7xl px-4 pt-16">
          <h2 className="mb-6 text-center text-2xl font-bold">{home.trustTitle}</h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {home.trustItems.map((t, i) => {
              const Icon = TRUST_ICONS[i % TRUST_ICONS.length];
              return (
                <div key={i} className="card p-5 text-center">
                  <Icon className="mx-auto mb-3 text-brand" size={32} />
                  <div className="font-semibold">{t.title}</div>
                  <p className="mt-1 text-sm text-gray-600">{t.text}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {home.showReviews && reviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16">
          <h2 className="mb-6 text-center text-2xl font-bold">কাস্টমারদের মতামত</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {reviews.map((r) => (
              <div key={r.id} className="card p-5">
                <div className="mb-2 flex">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={16} className={i < r.rating ? "fill-amber-400 text-amber-400" : "text-gray-300"} />
                  ))}
                </div>
                <p className="text-sm text-gray-700">{r.text}</p>
                {r.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image} alt="" loading="lazy" className="mt-3 max-h-60 rounded-lg" />
                )}
                <div className="mt-3 text-sm font-semibold">— {r.name}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
