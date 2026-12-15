import ProductListing, { type ListingParams } from "@/components/shop/ProductListing";

export const metadata = { title: "সব প্রোডাক্ট" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<ListingParams> }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">{sp.q ? `"${sp.q}" — সার্চ ফলাফল` : "সব প্রোডাক্ট"}</h1>
      <ProductListing params={sp} basePath="/shop" />
    </div>
  );
}
