import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { categoryTree, navCategories } from "@/lib/catalog";
import { db } from "@/lib/db";
import { currentCustomer } from "@/lib/customer-auth";
import { CartProvider } from "@/components/shop/CartProvider";
import Tracking from "@/components/shop/Tracking";
import { HeaderAccount, HeaderCart, MobileMenu } from "@/components/shop/HeaderClient";
import { SocialIcon, waLink, type SocialName } from "@/components/shop/SocialIcon";
import { Phone, MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { general } = await getSettings("general");
  return {
    title: { default: `${general.siteName} — ${general.tagline}`, template: `%s | ${general.siteName}` },
    description: general.tagline,
    icons: { icon: general.favicon || "/brand/icon-192.png", apple: "/brand/apple-touch-icon.png" },
  };
}

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [{ general, footer }, cats, pages, tree, me] = await Promise.all([
    getSettings("general", "footer"),
    navCategories(),
    db.page.findMany({ where: { showInFooter: true }, select: { slug: true, title: true }, orderBy: { title: "asc" } }),
    categoryTree(),
    currentCustomer(),
  ]);
  const nav = [
    { href: "/", label: "হোম" },
    { href: "/shop", label: "সব প্রোডাক্ট" },
    ...cats.slice(0, 4).map((c) => ({ href: `/category/${c.slug}`, label: c.name })),
    { href: "/about", label: "আমাদের সম্পর্কে" },
  ];
  const socials = (["facebook", "instagram", "youtube", "tiktok"] as SocialName[]).filter((s) => footer[s]);

  return (
    <CartProvider>
      <div style={{ ["--brand" as string]: general.primaryColor, ["--accent" as string]: general.accentColor, background: general.backgroundColor || "#ffffff" }} className="flex min-h-screen flex-col">
        <Tracking />
        {general.announcement && (
          <div className="bg-brand px-4 py-1.5 text-center text-xs text-white sm:text-sm">{general.announcement}</div>
        )}
        <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
            <MobileMenu nav={nav} tree={tree} />
            <Link href="/" className="flex items-center gap-2 text-xl font-bold text-brand">
              {general.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={general.logo} alt={general.siteName} className="h-8 w-auto sm:h-10" />
              ) : (
                general.siteName
              )}
            </Link>
            <nav className="ml-6 hidden flex-1 items-center gap-5 text-sm font-medium lg:flex">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="hover:text-brand">{n.label}</Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <HeaderAccount avatar={me?.avatar} name={me?.name} />
              <HeaderCart />
              <Link href={general.headerButtonLink || "/shop"} className="btn-accent hidden text-sm sm:inline-flex">
                {general.headerButtonText}
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-16 bg-gray-900 text-gray-300">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="mb-3 text-lg font-bold text-white">{general.siteName}</div>
              <p className="text-sm leading-relaxed">{footer.about}</p>
              <div className="mt-4 flex gap-3">
                {socials.map((s) => (
                  <a key={s} href={footer[s]} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full bg-white">
                    <SocialIcon name={s} size={18} />
                  </a>
                ))}
                {footer.whatsapp && (
                  <a href={waLink(footer.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full bg-white">
                    <SocialIcon name="whatsapp" size={18} />
                  </a>
                )}
              </div>
            </div>
            <div>
              <div className="mb-3 font-semibold text-white">ক্যাটাগরি</div>
              <ul className="space-y-2 text-sm">
                {cats.map((c) => (
                  <li key={c.slug}><Link href={`/category/${c.slug}`} className="hover:text-white">{c.name}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-3 font-semibold text-white">তথ্য ও নীতিমালা</div>
              <ul className="space-y-2 text-sm">
                <li><Link href="/about" className="hover:text-white">আমাদের সম্পর্কে</Link></li>
                {pages.filter((p) => p.slug !== "about").map((p) => (
                  <li key={p.slug}><Link href={`/${p.slug}`} className="hover:text-white">{p.title}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-3 font-semibold text-white">যোগাযোগ</div>
              <ul className="space-y-3 text-sm">
                <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0" />{general.address}</li>
                <li className="flex gap-2"><Phone size={16} className="mt-0.5 shrink-0" /><a href={`tel:${general.phone}`}>{general.phone}</a></li>
                {general.whatsapp && (
                  <li className="flex gap-2"><SocialIcon name="whatsapp" size={16} /><a href={waLink(general.whatsapp)} target="_blank" rel="noopener noreferrer">{general.whatsapp}</a></li>
                )}
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 py-4 text-center text-xs text-gray-500">{footer.copyright}</div>
        </footer>

        {general.whatsapp && (
          <a href={waLink(general.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
            className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg">
            <SocialIcon name="whatsapp" size={30} color="#fff" />
          </a>
        )}
      </div>
    </CartProvider>
  );
}
