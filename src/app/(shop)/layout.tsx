import { getSettings } from "@/lib/settings";
import { getLang } from "@/lib/i18n/server";
import { localize } from "@/lib/i18n";
import ShopShell from "@/components/shop/ShopShell";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const lang = await getLang();
  const { general } = localize(lang, await getSettings("general"));
  return {
    title: { default: `${general.siteName} — ${general.tagline}`, template: `%s | ${general.siteName}` },
    description: general.tagline,
    openGraph: { type: "website", siteName: general.siteName, title: `${general.siteName} — ${general.tagline}`, description: general.tagline, images: ["/brand/icon-512.png"] },
    icons: { icon: general.favicon || "/brand/icon-192.png", apple: "/brand/apple-touch-icon.png" },
  };
}

export async function generateViewport() {
  return { themeColor: (await getSettings("general")).general.primaryColor };
}

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <ShopShell>{children}</ShopShell>;
}
