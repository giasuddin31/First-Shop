import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { allowedParts } from "@/lib/draft";
import ShopShell from "@/components/shop/ShopShell";
import HomeView from "@/components/shop/HomeView";

export const dynamic = "force-dynamic";
export const metadata = { title: "হোমপেজের প্রিভিউ", robots: { index: false } };

/**
 * খসড়াসহ হোমপেজ — শুধু লগইন করা অ্যাডমিন দেখে, ট্র্যাকিং চলে না।
 * ?theme=<id> দিলে সেভ না করা থিম; ?embed=1 হলে থিম পেজের ভেতরের ছোট প্রিভিউ (ক্লিক কাজ করে না)
 */
export default async function Preview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requireAdmin();
  if (!allowedParts(u.permissions).length) redirect("/admin?denied=content.edit");
  const { theme, embed } = await searchParams;
  return (
    <>
      {!embed && <div className="bg-amber-300 px-4 py-2 text-center text-sm font-medium text-amber-950">এটা শুধু প্রিভিউ — কাস্টমাররা এখনো এটা দেখছে না। লাইভ করতে অ্যাডমিনে ফিরে &quot;হোমপেজে আপডেট করুন&quot; চাপুন।</div>}
      <div inert={!!embed}>
        <ShopShell draft themeId={theme}><HomeView draft /></ShopShell>
      </div>
    </>
  );
}
