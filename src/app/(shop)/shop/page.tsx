import ProductListing, { type ListingParams } from "@/components/shop/ProductListing";
import { WithSidebar } from "@/components/shop/CategorySidebar";
import { categoryTree } from "@/lib/catalog";
import { getSetting } from "@/lib/settings";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: makeT(await getLang())("সব প্রোডাক্ট") };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<ListingParams> }) {
  const lang = await getLang();
  const t = makeT(lang);
  const [sp, home, tree] = localize(lang, await Promise.all([searchParams, getSetting("home"), categoryTree()]));
  const body = (
    <div className="py-8">
      <h1 className="mb-6 text-2xl font-bold">{sp.q ? t("\"{q}\" — সার্চ ফলাফল", { q: sp.q }) : t("সব প্রোডাক্ট")}</h1>
      <ProductListing params={sp} basePath="/shop" />
    </div>
  );
  return home.categorySidebar ? <WithSidebar tree={tree}>{body}</WithSidebar> : <div className="mx-auto max-w-7xl px-4">{body}</div>;
}
