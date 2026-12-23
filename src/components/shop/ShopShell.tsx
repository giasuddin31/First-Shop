import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { getDraftSettings } from "@/lib/draft";
import { siteTheme, themeVars } from "@/lib/site-themes";
import { categoryTree, navCategories } from "@/lib/catalog";
import { db } from "@/lib/db";
import { currentCustomer } from "@/lib/customer-auth";
import { CartProvider } from "@/components/shop/CartProvider";
import Tracking from "@/components/shop/Tracking";
import { HeaderAccount, HeaderCart, MobileMenu } from "@/components/shop/HeaderClient";
import { SocialIcon, waLink, type SocialName } from "@/components/shop/SocialIcon";
import { Banknote, Phone, MapPin, Search } from "lucide-react";
import { PaymentMethods } from "@/components/shop/PaymentMethods";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";
import { LangProvider, LangSwitch } from "@/components/shop/LangProvider";

/**
 * দোকানের হেডার + ফুটার। সাধারণ পেজে শুধু লাইভ সেটিংস পড়ে;
 * draft শুধু অ্যাডমিনের প্রিভিউ পেজ (/admin/preview) দেয়, themeId দিলে সেভ না করা থিমও দেখা যায়।
 */
export default async function ShopShell({ children, draft = false, themeId }: { children: React.ReactNode; draft?: boolean; themeId?: string }) {
  const lang = await getLang();
  const t = makeT(lang);
  const [{ general, footer, theme: picked }, cats, pages, tree, me] = localize(lang, await Promise.all([
    draft ? getDraftSettings("general", "footer", "theme") : getSettings("general", "footer", "theme"),
    navCategories(),
    db.page.findMany({ where: { showInFooter: true }, select: { slug: true, title: true, titleEn: true }, orderBy: { title: "asc" } }),
    categoryTree(),
    currentCustomer(),
  ]));
  const nav = [
    { href: "/", label: t("হোম") },
    { href: "/shop", label: t("সব প্রোডাক্ট") },
    ...cats.slice(0, 4).map((c) => ({ href: `/category/${c.slug}`, label: c.name })),
    { href: "/about", label: t("আমাদের সম্পর্কে") },
    { href: "/track", label: t("অর্ডার ট্র্যাক") },
  ];
  const theme = siteTheme(themeId ?? picked.id);
  const socials = (["facebook", "instagram", "youtube", "tiktok"] as SocialName[]).filter((s) => footer[s]);

  return (
    <LangProvider lang={lang}>
    <CartProvider>
      <div data-shop-shell data-site-theme={theme?.id} style={{ ["--brand" as string]: general.primaryColor, ["--accent" as string]: general.accentColor, background: general.backgroundColor || "#ffffff", ...(theme && themeVars(theme)) }} className="flex min-h-screen flex-col">
        {!draft && <Tracking />}
        {general.announcement && (
          <div className="site-bar bg-brand px-4 py-1.5 text-center text-xs text-white sm:text-sm">{general.announcement}</div>
        )}
        <header className="site-header sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
            <MobileMenu nav={nav} tree={tree} />
            <Link href="/" className="site-logo flex items-center gap-2 text-xl font-bold text-brand">
              {general.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={general.logo} alt={general.siteName} className="h-8 w-auto sm:h-10" />
              ) : (
                general.siteName
              )}
            </Link>
            <SearchBox label={t("প্রোডাক্ট খুঁজুন...")} button={t("খুঁজুন")} className="mx-4 hidden max-w-2xl flex-1 lg:flex" />
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <LangSwitch />
              <HeaderAccount avatar={me?.avatar} name={me?.name} />
              <HeaderCart />
              <Link href={general.headerButtonLink || "/shop"} className="btn-accent hidden text-sm sm:inline-flex">
                {general.headerButtonText}
              </Link>
            </div>
          </div>
        </header>
        {/* মোবাইলে সার্চ, ডেস্কটপে মেনু — স্ক্রল করলে সরে যায়, উপরের হেডার থাকে */}
        <div className="site-nav border-b border-gray-200 bg-white">
          <SearchBox label={t("প্রোডাক্ট খুঁজুন...")} button={t("খুঁজুন")} className="flex px-4 py-2 lg:hidden" />
          <nav className="mx-auto hidden h-11 max-w-7xl items-center gap-6 px-4 text-sm font-medium lg:flex">
            {nav.map((n) => <Link key={n.href} href={n.href} className="whitespace-nowrap hover:text-brand">{n.label}</Link>)}
          </nav>
        </div>

        <main className="flex-1">{children}</main>

        <PaymentMethods title={footer.paymentTitle} enabled={footer} cod={footer.payCod} codLabel={t("ক্যাশ অন ডেলিভারি")} />

        <footer className="site-footer border-t border-gray-200 bg-[#f4f6f4] text-gray-700">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className="col-span-2 lg:col-span-1">
              <Link href="/" className="site-logo inline-block text-xl font-bold text-brand">
                {general.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={general.logo} alt={general.siteName} className="h-10 w-auto" loading="lazy" />
                ) : general.siteName}
              </Link>
              {footer.about && <p className="mt-3 text-sm leading-relaxed soft text-gray-600">{footer.about}</p>}
              {general.phone && (
                <div className="mt-4">
                  <div className="soft text-xs text-gray-500">{t("প্রশ্ন আছে? কল করুন")}</div>
                  <a href={`tel:${general.phone}`} className="title text-lg font-bold text-gray-900">{general.phone}</a>
                </div>
              )}
              <div className="mt-4 flex gap-2.5">
                {socials.map((s) => (
                  <a key={s} href={footer[s]} target="_blank" rel="noopener noreferrer" aria-label={s} className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-gray-200">
                    <SocialIcon name={s} size={18} />
                  </a>
                ))}
                {footer.whatsapp && (
                  <a href={waLink(footer.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-gray-200">
                    <SocialIcon name="whatsapp" size={18} />
                  </a>
                )}
              </div>
            </div>
            <FooterCol title={t("কোম্পানি")}>
              <li><Link href="/about" className="hover:text-brand">{t("আমাদের সম্পর্কে")}</Link></li>
              <li><Link href="/about#contact" className="hover:text-brand">{t("যোগাযোগ")}</Link></li>
              <li><Link href="/shop" className="hover:text-brand">{t("সব প্রোডাক্ট")}</Link></li>
              {cats.slice(0, 3).map((c) => <li key={c.slug}><Link href={`/category/${c.slug}`} className="hover:text-brand">{c.name}</Link></li>)}
            </FooterCol>
            <FooterCol title={t("আমার অ্যাকাউন্ট")}>
              <li><Link href="/account/login" className="hover:text-brand">{t("লগইন")}</Link></li>
              <li><Link href="/account" className="hover:text-brand">{t("আমার অর্ডার")}</Link></li>
              <li><Link href="/track" className="hover:text-brand">{t("অর্ডার ট্র্যাক")}</Link></li>
              <li><Link href="/account" className="hover:text-brand">{t("পয়েন্ট ও গিফট")}</Link></li>
              <li><Link href="/cart" className="hover:text-brand">{t("কার্ট")}</Link></li>
            </FooterCol>
            <FooterCol title={t("কাস্টমার সার্ভিস")} className="col-span-2 sm:col-span-1">
              {pages.filter((p) => p.slug !== "about").map((p) => (
                <li key={p.slug}><Link href={`/${p.slug}`} className="hover:text-brand">{p.title}</Link></li>
              ))}
              {general.address && <li className="flex gap-2 pt-1 soft text-gray-600"><MapPin size={15} className="mt-0.5 shrink-0" />{general.address}</li>}
              {general.whatsapp && <li className="flex gap-2"><Phone size={15} className="mt-0.5 shrink-0" /><a href={waLink(general.whatsapp)} target="_blank" rel="noopener noreferrer" className="hover:text-brand">WhatsApp: {general.whatsapp}</a></li>}
            </FooterCol>
          </div>
          <div className="site-footer-end border-t border-gray-200">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 soft text-xs text-gray-500 sm:flex-row">
              <span>{footer.copyright}</span>
              <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 font-semibold text-brand ring-1 ring-gray-200">
                <Banknote size={16} /> {t("ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে টাকা দিন")}
              </span>
            </div>
          </div>
        </footer>

        {general.whatsapp && (
          <a href={waLink(general.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
            className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg">
            <SocialIcon name="whatsapp" size={30} color="#fff" />
          </a>
        )}
      </div>
    </CartProvider>
    </LangProvider>
  );
}

/** সাধারণ GET ফর্ম — জাভাস্ক্রিপ্ট ছাড়াও চলে */
function SearchBox({ label, button, className }: { label: string; button: string; className: string }) {
  return (
    <form action="/shop" role="search" className={className}>
      <input type="search" name="q" required maxLength={80} placeholder={label} aria-label={label} className="h-10 w-full min-w-0 rounded-l-lg border border-r-0 border-gray-300 bg-white px-3 text-sm outline-none focus:border-brand" />
      <button aria-label={button} className="flex h-10 w-12 shrink-0 items-center justify-center rounded-r-lg search-btn bg-brand text-white"><Search size={18} /></button>
    </form>
  );
}

function FooterCol({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="title mb-3 text-sm font-bold uppercase tracking-wide text-gray-900">{title}</div>
      <ul className="space-y-2 text-sm">{children}</ul>
    </div>
  );
}
