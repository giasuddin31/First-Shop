import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { taka } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { quickStock } from "@/app/actions/admin/products";
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "প্রোডাক্ট" };

export default async function Products({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireAdmin("products.view");
  const sp = await searchParams;
  const where: Prisma.ProductWhereInput = {};
  if (sp.q) where.OR = [{ name: { contains: sp.q } }, { sku: { contains: sp.q } }];
  if (sp.cat) where.categoryId = sp.cat === "none" ? null : sp.cat;
  if (sp.stock === "out") where.AND = [{ trackStock: true }, { stock: { lte: 0 } }];
  const [products, cats] = await Promise.all([
    db.product.findMany({ where, orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }], include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, category: true }, take: 500 }),
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const edit = can(u.permissions, "products.edit");
  return (
    <div>
      <PageHeader title="প্রোডাক্ট">{edit && <><Link href="/admin/products/import" className="btn-outline text-sm">Excel থেকে ইমপোর্ট</Link><Link href="/admin/products/new" className="btn-primary text-sm">+ নতুন প্রোডাক্ট</Link></>}</PageHeader>
      <Flash sp={sp} />
      <form className="card mb-3 flex flex-wrap gap-2 p-3">
        <input name="q" defaultValue={sp.q} placeholder="নাম বা SKU" className="input max-w-xs" />
        <select name="cat" defaultValue={sp.cat || ""} className="input w-auto">
          <option value="">সব ক্যাটাগরি</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="none">ক্যাটাগরি ছাড়া</option>
        </select>
        <select name="stock" defaultValue={sp.stock || ""} className="input w-auto"><option value="">সব স্টক</option><option value="out">স্টক আউট</option></select>
        <button className="btn-primary text-sm">খুঁজুন</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="p-3">প্রোডাক্ট</th><th>ক্যাটাগরি</th><th>দাম</th><th>স্টক</th><th>অবস্থা</th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-t border-gray-100">
                <td className="p-3">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                    {p.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0].url} alt="" className="h-10 w-10 rounded object-cover" />
                    ) : <div className="h-10 w-10 rounded bg-gray-100" />}
                    <span className="font-medium text-teal-800">{p.name}</span>
                  </Link>
                </td>
                <td>{p.category?.name || "—"}</td>
                <td>{taka(p.price)}</td>
                <td>
                  {p.trackStock ? (
                    edit && p.variantStock ? (
                      <Link href={`/admin/products/${p.id}#variant-stock`} className="hover:underline" title="কালার/সাইজ অনুযায়ী স্টক">{p.stock} <span className="text-xs text-gray-500">(ভ্যারিয়েন্ট)</span></Link>
                    ) : edit ? (
                      <form action={quickStock} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={p.id} />
                        <input name="stock" type="number" defaultValue={p.stock} className={`input w-20 py-1 ${p.stock <= 0 ? "border-red-400 text-red-600" : ""}`} />
                        <button className="text-xs text-teal-700">✓</button>
                      </form>
                    ) : p.stock
                  ) : <span className="text-gray-400">ট্র্যাক নেই</span>}
                </td>
                <td>{p.active ? <span className="text-green-700">চালু</span> : <span className="text-gray-400">বন্ধ</span>}</td>
              </tr>
            ))}
            {!products.length && <tr><td colSpan={5} className="p-8 text-center text-gray-500">কোনো প্রোডাক্ট নেই</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
