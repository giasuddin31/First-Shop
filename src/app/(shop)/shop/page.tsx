import ProductListing, { type ListingParams } from "@/components/shop/ProductListing";
import { WithSidebar } from "@/components/shop/CategorySidebar";
import { categoryTree } from "@/lib/catalog";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "সব প্রোডাক্ট" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<ListingParams> }) {
  const [sp, home, tree] = await Promise.all([searchParams, getSetting("home"), categoryTree()]);
  const body = (
    <div className="py-8">
      <h1 className="mb-6 text-2xl font-bold">{sp.q ? `"${sp.q}" — সার্চ ফলাফল` : "সব প্রোডাক্ট"}</h1>
      <ProductListing params={sp} basePath="/shop" />
    </div>
  );
  return home.categorySidebar ? <WithSidebar tree={tree}>{body}</WithSidebar> : <div className="mx-auto max-w-7xl px-4">{body}</div>;
}
