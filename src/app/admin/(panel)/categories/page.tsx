import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SortableList from "@/components/admin/SortableList";
import { reorderCategories, saveCategory } from "@/app/actions/admin/catalog";
import { SubmitButton } from "@/components/admin/ui";

export const metadata = { title: "ক্যাটাগরি" };

export default async function Categories({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("categories.edit");
  const sp = await searchParams;
  const cats = await db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <div className="max-w-4xl">
      <PageHeader title="ক্যাটাগরি ম্যানেজমেন্ট" />
      <Flash sp={sp} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="mb-2 text-sm text-gray-600">টেনে বা তীর দিয়ে ক্যাটাগরির ক্রম ঠিক করুন (মেনু ও হোমপেজে এই ক্রমে দেখাবে)। ক্যাটাগরিতে ক্লিক করে এডিট ও প্রোডাক্টের সিরিয়াল ঠিক করুন।</p>
          <SortableList
            items={cats.map((c) => ({
              id: c.id, image: c.image,
              label: <Link href={`/admin/categories/${c.id}`} className="font-medium text-teal-800">{c.name} <span className="text-xs text-gray-500">({c._count.products}টি প্রোডাক্ট){!c.active && " · বন্ধ"}</span></Link>,
            }))}
            onSave={reorderCategories}
          />
        </div>
        <form action={saveCategory} className="card h-fit space-y-3 p-4">
          <h2 className="font-semibold">নতুন ক্যাটাগরি</h2>
          <input name="name" required placeholder="ক্যাটাগরির নাম" className="input" />
          <input type="hidden" name="active" value="on" />
          <SubmitButton>যোগ করুন</SubmitButton>
        </form>
      </div>
    </div>
  );
}
