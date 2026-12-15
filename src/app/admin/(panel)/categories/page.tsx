import Link from "next/link";
import { db } from "@/lib/db";
import { bnNum } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SortableList from "@/components/admin/SortableList";
import { addDefaults, reorderCategories, saveCategory } from "@/app/actions/admin/catalog";
import { SubmitButton } from "@/components/admin/ui";
import IconPicker from "@/components/admin/IconPicker";
import { CategoryIcon } from "@/lib/category-icons";

export const metadata = { title: "ক্যাটাগরি" };

export default async function Categories({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("categories.edit");
  const sp = await searchParams;
  const all = await db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } }, parent: { select: { name: true } } } });
  // মূল ক্যাটাগরির ঠিক নিচে তার সাব-ক্যাটাগরি
  const roots = all.filter((c) => !c.parentId);
  const cats = [...roots.flatMap((r) => [r, ...all.filter((c) => c.parentId === r.id)]), ...all.filter((c) => c.parentId && !roots.some((r) => r.id === c.parentId))];
  return (
    <div className="max-w-4xl">
      <PageHeader title="ক্যাটাগরি ম্যানেজমেন্ট">
        <form action={addDefaults}><SubmitButton className="btn-outline text-sm">+ ডিফল্ট ক্যাটাগরি যোগ করুন (২৪টি মূল + সাব)</SubmitButton></form>
      </PageHeader>
      <Flash sp={sp} />
      {sp.added != null && <div className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{Number(sp.added) ? `✓ ${bnNum(sp.added)}টি নতুন ক্যাটাগরি/সাব-ক্যাটাগরি যোগ হয়েছে। নিচে থেকে নাম, আইকন বা সিরিয়াল বদলাতে পারবেন।` : "সব ডিফল্ট ক্যাটাগরি আগেই আছে।"}</div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="mb-2 text-sm text-gray-600">টেনে বা তীর দিয়ে ক্যাটাগরির ক্রম ঠিক করুন (সাইডবার, মেনু ও হোমপেজে এই ক্রমে দেখাবে; সাব-ক্যাটাগরি তার মূল ক্যাটাগরির নিচে)। ক্যাটাগরিতে ক্লিক করে এডিট ও প্রোডাক্টের সিরিয়াল ঠিক করুন।</p>
          <SortableList
            items={cats.map((c) => ({
              id: c.id, image: c.icon ? null : c.image,
              label: <Link href={`/admin/categories/${c.id}`} className={`flex items-center gap-2 font-medium text-teal-800 ${c.parentId ? "pl-6" : ""}`}>{c.parentId && <span className="text-gray-400">↳</span>}{c.icon && <CategoryIcon icon={c.icon} />}{c.name} <span className="text-xs text-gray-500">({c._count.products}টি প্রোডাক্ট){!c.active && " · বন্ধ"}</span></Link>,
            }))}
            onSave={reorderCategories}
          />
        </div>
        <form action={saveCategory} className="card h-fit space-y-3 p-4">
          <h2 className="font-semibold">নতুন ক্যাটাগরি</h2>
          <input name="name" required placeholder="ক্যাটাগরির নাম" className="input" />
          <input name="nameEn" placeholder="নাম (English, ঐচ্ছিক)" className="input" />
          <select name="parentId" className="input" defaultValue="">
            <option value="">মূল ক্যাটাগরি</option>
            {roots.map((r) => <option key={r.id} value={r.id}>সাব-ক্যাটাগরি: {r.name}-এর নিচে</option>)}
          </select>
          <IconPicker name="icon" />
          <input type="hidden" name="active" value="on" />
          <SubmitButton>যোগ করুন</SubmitButton>
        </form>
      </div>
    </div>
  );
}
