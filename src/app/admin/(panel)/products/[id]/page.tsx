import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import Flash, { PageHeader } from "@/components/admin/Flash";
import ProductForm from "@/components/admin/ProductForm";
import { ConfirmSubmit, SubmitButton } from "@/components/admin/ui";
import { deleteProduct, duplicateProduct } from "@/app/actions/admin/products";

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("products.edit");
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  const [p, cats, all] = await Promise.all([
    isNew ? null : db.product.findUnique({
      where: { id },
      include: { images: { orderBy: { sortOrder: "asc" } }, colors: { orderBy: { sortOrder: "asc" } }, sizes: { orderBy: { sortOrder: "asc" } }, upsells: { orderBy: { sortOrder: "asc" } }, suggested: { orderBy: { sortOrder: "asc" } }, variants: { select: { colorId: true, sizeId: true, stock: true } } },
    }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, price: true } }),
  ]);
  if (!isNew && !p) notFound();
  return (
    <div className="max-w-5xl">
      <PageHeader title={isNew ? "নতুন প্রোডাক্ট" : "প্রোডাক্ট এডিট"}>
        <Link href="/admin/products" className="btn-outline text-sm">← সব প্রোডাক্ট</Link>
        {p && <Link href={`/product/${p.slug}`} target="_blank" className="btn-outline text-sm">সাইটে দেখুন</Link>}
        {p && <form action={duplicateProduct}><input type="hidden" name="id" value={p.id} /><SubmitButton className="btn-outline text-sm">কপি তৈরি</SubmitButton></form>}
      </PageHeader>
      <Flash sp={sp} />
      <ProductForm
        product={p ? {
          ...p,
          images: p.images.map((i) => i.url),
          upsells: p.upsells.map((u) => ({ upsellId: u.upsellId, offerType: u.offerType, offerValue: u.offerValue })),
          suggested: p.suggested.map((s) => s.suggestedId),
        } : null}
        categories={cats}
        allProducts={all.filter((x) => x.id !== p?.id)}
      />
      {p && (
        <form action={deleteProduct} className="mt-8 border-t pt-4">
          <input type="hidden" name="id" value={p.id} />
          <ConfirmSubmit>প্রোডাক্ট ডিলিট করুন</ConfirmSubmit>
          <p className="mt-1 text-xs text-gray-500">ডিলিটের বদলে &quot;চালু&quot; টিক তুলে দিলে প্রোডাক্ট লুকানো থাকবে, পুরনো অর্ডারের রেকর্ডও ঠিক থাকবে।</p>
        </form>
      )}
    </div>
  );
}
