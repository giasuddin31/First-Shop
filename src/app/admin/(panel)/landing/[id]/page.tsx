import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import Flash, { PageHeader } from "@/components/admin/Flash";
import LandingEditor from "@/components/admin/LandingEditor";
import LandingSettings from "@/components/admin/LandingSettings";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { deleteLanding, duplicateLanding } from "@/app/actions/admin/landing";

export default async function EditLanding({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("landing.edit");
  const { id } = await params;
  const sp = await searchParams;
  const [lp, products] = await Promise.all([
    db.landingPage.findUnique({ where: { id }, include: { products: { orderBy: { sortOrder: "asc" } } } }),
    db.product.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, price: true } }),
  ]);
  if (!lp) notFound();
  const tab = sp.tab === "settings" ? "settings" : "design";
  return (
    <div>
      <PageHeader title={lp.title}>
        <Link href="/admin/landing" className="btn-outline text-sm">← সব ল্যান্ডিং</Link>
        <Link href={`/lp/${lp.slug}`} target="_blank" className="btn-outline text-sm">প্রিভিউ / লাইভ দেখুন</Link>
        <form action={duplicateLanding}><input type="hidden" name="id" value={lp.id} /><SubmitButton className="btn-outline text-sm">কপি তৈরি</SubmitButton></form>
      </PageHeader>
      <Flash sp={sp} />
      {!lp.published && <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">এই পেজটি এখনো ড্রাফট। &quot;প্রোডাক্ট ও সেটিংস&quot; ট্যাবে গিয়ে পাবলিশ করুন।</div>}
      <div className="mb-4 flex gap-2 border-b">
        <Link href={`/admin/landing/${lp.id}`} className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === "design" ? "border-teal-700 text-teal-800" : "border-transparent text-gray-500"}`}>ডিজাইন (ভিজুয়াল এডিটর)</Link>
        <Link href={`/admin/landing/${lp.id}?tab=settings`} className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === "settings" ? "border-teal-700 text-teal-800" : "border-transparent text-gray-500"}`}>প্রোডাক্ট ও সেটিংস</Link>
      </div>
      {tab === "design" ? (
        <LandingEditor id={lp.id} html={lp.html} />
      ) : (
        <div className="max-w-3xl">
          <LandingSettings lp={{ ...lp, products: lp.products.map((p) => ({ productId: p.productId, preselected: p.preselected })) }} products={products} />
          <form action={deleteLanding} className="mt-8 border-t pt-4"><input type="hidden" name="id" value={lp.id} /><ConfirmSubmit>ল্যান্ডিং পেজ ডিলিট</ConfirmSubmit></form>
        </div>
      )}
    </div>
  );
}
