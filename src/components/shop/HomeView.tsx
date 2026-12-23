import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getDraftBanners, getDraftReviews, getDraftSettings } from "@/lib/draft";
import { cardSelect, categoryTree, navCategories } from "@/lib/catalog";
import { WithSidebar } from "@/components/shop/CategorySidebar";
import { BannerCards, CategoryTiles } from "@/components/shop/HomeRows";
import ProductCard from "@/components/shop/ProductCard";
import HeroSlider from "@/components/shop/HeroSlider";
import OwnerCard from "@/components/shop/OwnerCard";
import { BadgeCheck, Truck, RotateCcw, Wallet, Star } from "lucide-react";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";

const TRUST_ICONS = [Wallet, Truck, RotateCcw, BadgeCheck];

/** হোমপেজ। draft শুধু অ্যাডমিনের প্রিভিউতে — সাইটে সবসময় শেষবার "আপডেট" করা অবস্থা দেখায় */
export default async function HomeView({ draft = false }: { draft?: boolean }) {
  const lang = await getLang();
  const t = makeT(lang);
  const [{ general, home }, banners, cats, products, reviews, tree] = localize(lang, await Promise.all([
    draft ? getDraftSettings("general", "home") : getSettings("general", "home"),
    draft ? getDraftBanners().then((l) => l.filter((b) => b.active)) : db.banner.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    navCategories(),
    db.product.findMany({
      where: { active: true },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
      take: 16,
      select: cardSelect,
    }),
    draft
      ? getDraftReviews().then((l) => l.filter((r) => r.active && r.showHome).slice(0, 9))
      : db.review.findMany({ where: { active: true, showHome: true }, orderBy: { sortOrder: "asc" }, take: 9 }),
    categoryTree(),
  ]));
  // ইংরেজি ছবি দেওয়া আছে কিন্তু মোবাইলের ইংরেজি ছবি নেই — মোবাইলেও ইংরেজি ছবিটাই
  const shown = banners.map((b) => (lang === "en" && b.imageEn && !b.mobileImageEn ? { ...b, mobileImage: null } : b));
  const heroes = shown.filter((b) => b.placement !== "card");
  const cards = shown.filter((b) => b.placement === "card");
  const side = home.categorySidebar && tree.length > 0;
  // সাইডবার থাকলে সেকশনগুলো ডান কলামে বসে, তাই নিজের max-width/padding লাগে না
  const box = side ? "" : "mx-auto max-w-7xl px-4";

  const content = (

    <div className={side ? "pt-4" : ""}>
      {heroes.length > 0 && <h1 className="sr-only">{general.siteName} — {general.tagline}</h1>}
      {heroes.length > 0 ? (
        <div className={side ? "overflow-hidden rounded-xl" : ""}><HeroSlider banners={heroes} /></div>
      ) : (
        <section className={`bg-gradient-to-br from-brand to-brand-dark text-white ${side ? "overflow-hidden rounded-xl" : ""}`}>
          <div className={side ? "px-6 py-14 sm:px-10 sm:py-20" : "mx-auto max-w-7xl px-4 py-16 sm:py-24"}>
            <h1 className="max-w-2xl text-3xl font-bold sm:text-5xl">{t("মানসম্মত পণ্য, ঘরে বসে ক্যাশ অন ডেলিভারি")}</h1>
            <p className="mt-4 max-w-xl text-white/80">{t("পছন্দের প্রোডাক্ট অর্ডার করুন — হাতে পেয়ে টাকা দিন।")}</p>
            <Link href="/shop" className="mt-8 inline-flex rounded-lg bg-white px-6 py-3 font-semibold text-brand">{t("এখনই কিনুন")}</Link>
          </div>
        </section>
      )}

      {cards.length > 0 && <div className={`${box} pt-6`}><BannerCards cards={cards} /></div>}
      {home.showOwner && home.ownerPosition === "top" && <div className={`${box} pt-8`}><OwnerCard o={home} /></div>}

      {home.showCategories && cats.length > 0 && (
        <div className={`${box} pt-8`}><CategoryTiles cats={cats} title={t("ক্যাটাগরি")} /></div>
      )}

      {home.showFeatured && (
        <section className={`${box} pt-12`}>
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-2xl font-bold">{home.featuredTitle}</h2>
            <Link href="/shop" className="text-sm font-medium text-brand">{t("সব দেখুন →")}</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
          {products.length === 0 && <p className="text-gray-500">{t("এখনো কোনো প্রোডাক্ট যোগ করা হয়নি।")}</p>}
        </section>
      )}

      {home.showTrust && (
        <section className={`${box} pt-16`}>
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
        <section className={`${box} pt-16`}>
          <h2 className="mb-6 text-center text-2xl font-bold">{t("কাস্টমারদের মতামত")}</h2>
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
      {home.showOwner && home.ownerPosition !== "top" && <div className={`${box} pt-16`}><OwnerCard o={home} /></div>}
    </div>
  );
  return side ? <WithSidebar tree={tree}>{content}</WithSidebar> : content;
}
