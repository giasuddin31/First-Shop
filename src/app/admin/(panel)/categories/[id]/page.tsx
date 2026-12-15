import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { taka } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SortableList from "@/components/admin/SortableList";
import { SingleMedia } from "@/components/admin/MediaInput";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { deleteCategory, reorderProducts, saveCategory } from "@/app/actions/admin/catalog";

export default async function EditCategory({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("categories.edit");
  const { id } = await params;
  const sp = await searchParams;
  const c = await db.category.findUnique({ where: { id }, include: { products: { orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], include: { images: { take: 1, orderBy: { sortOrder: "asc" } } } } } });
  if (!c) notFound();
  return (
    <div className="max-w-5xl">
      <PageHeader title={`ক্যাটাগরি: ${c.name}`}>
        <Link href="/admin/categories" className="btn-outline text-sm">← সব ক্যাটাগরি</Link>
        <Link href={`/category/${c.slug}`} target="_blank" className="btn-outline text-sm">সাইটে দেখুন</Link>
      </PageHeader>
      <Flash sp={sp} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <h2 className="mb-1 font-semibold">প্রোডাক্টের সিরিয়াল (ম্যানুয়াল ক্রম)</h2>
          <p className="mb-3 text-sm text-gray-600">এই ক্যাটাগরি পেজে প্রোডাক্টগুলো ঠিক এই ক্রমে দেখাবে। নতুন প্রোডাক্ট নিজে থেকে শেষে যোগ হয় — অ্যাড চালানো প্রোডাক্টের জায়গা বদলাবে না।</p>
          <SortableList
            items={c.products.map((p) => ({
              id: p.id, image: p.images[0]?.url || null,
              label: <Link href={`/admin/products/${p.id}`} className="text-sm font-medium">{p.name}</Link>,
              extra: <span className="text-sm text-gray-500">{taka(p.price)}{!p.active && " · বন্ধ"}</span>,
            }))}
            onSave={reorderProducts}
          />
        </div>
        <div className="space-y-4">
          <form action={saveCategory} className="card space-y-3 p-4">
            <input type="hidden" name="id" value={c.id} />
            <div><label className="label">নাম</label><input name="name" defaultValue={c.name} required className="input" /></div>
            <div><label className="label">URL (slug)</label><input name="slug" defaultValue={c.slug} className="input" /></div>
            <div><label className="label">বর্ণনা</label><textarea name="description" rows={2} defaultValue={c.description || ""} className="input" /></div>
            <SingleMedia name="image" label="ছবি" defaultValue={c.image} />
            <div><label className="label">SEO টাইটেল</label><input name="seoTitle" defaultValue={c.seoTitle || ""} className="input" /></div>
            <div><label className="label">SEO ডেসক্রিপশন</label><textarea name="seoDescription" rows={2} defaultValue={c.seoDescription || ""} className="input" /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} /> চালু</label>
            <SubmitButton>সেভ করুন</SubmitButton>
          </form>
          <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><ConfirmSubmit>ক্যাটাগরি ডিলিট</ConfirmSubmit>
            <p className="mt-1 text-xs text-gray-500">প্রোডাক্টগুলো ডিলিট হবে না, শুধু ক্যাটাগরি ছাড়া হয়ে যাবে।</p></form>
        </div>
      </div>
    </div>
  );
}
