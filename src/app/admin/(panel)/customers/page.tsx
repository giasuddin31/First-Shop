import Link from "next/link";
import Avatar from "@/components/shop/Avatar";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { taka, dateTime } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "কাস্টমার" };

export default async function Customers({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireAdmin("customers.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.CustomerWhereInput = {};
  if (sp.q) where.OR = [{ phone: { contains: sp.q } }, { name: { contains: sp.q, mode: "insensitive" } }];
  const orderBy: Prisma.CustomerOrderByWithRelationInput = sp.sort === "points" ? { points: "desc" } : { lastOrderAt: "desc" };
  if (sp.district) where.district = sp.district;
  const [list, total, byDistrict, pendingGifts] = await Promise.all([
    db.customer.findMany({ where, orderBy, skip: (page - 1) * 50, take: 50, include: { _count: { select: { rewards: { where: { status: "PENDING" } } } } } }),
    db.customer.count({ where }),
    db.customer.groupBy({ by: ["district"], _count: true, _sum: { totalSpent: true }, orderBy: { _count: { district: "desc" } } }),
    db.customerReward.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 50, include: { customer: { select: { id: true, name: true, phone: true } } } }),
  ]);
  const all = byDistrict.reduce((s, d) => s + d._count, 0);
  return (
    <div>
      <PageHeader title={`কাস্টমার (${all} জন)`}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        {can(u.permissions, "customers.export") && <a href="/api/admin/export/customers" className="btn-outline text-sm">সব কাস্টমার এক্সপোর্ট (CSV)</a>}
      </PageHeader>
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div>
          <form className="card mb-3 flex flex-wrap gap-2 p-3">
            <input name="q" defaultValue={sp.q} placeholder="নাম বা ফোন" className="input max-w-xs" />
            {sp.district && <input type="hidden" name="district" value={sp.district} />}
            <button className="btn-primary text-sm">খুঁজুন</button>
            {(sp.q || sp.district) && <Link href="/admin/customers" className="btn-outline text-sm">রিসেট</Link>}
          </form>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="p-3">নাম</th><th>ফোন</th><th>জেলা</th><th className="text-right">অর্ডার</th><th className="text-right">মোট কেনা</th><th className="text-right"><Link href={`?${new URLSearchParams({ ...sp, sort: "points" })}`} className="underline decoration-dotted">পয়েন্ট ↓</Link></th><th className="pl-4">শেষ অর্ডার</th></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id} className="border-t border-gray-100">
                    <td className="p-3"><Link href={`/admin/customers/${c.id}`} className="inline-flex items-center gap-2 font-medium text-teal-800 hover:underline"><Avatar src={c.avatar} name={c.name} size={28} />{c.name}</Link>{c.passwordHash && <span className="ml-1 text-xs text-gray-400" title="অ্যাকাউন্ট চালু">●</span>}</td>
                    <td><Link href={`/admin/orders?q=${c.phone}`} className="text-teal-700">{c.phone}</Link></td>
                    <td>{c.district}</td><td className="text-right">{c.ordersCount}</td><td className="text-right">{taka(c.totalSpent)}</td>
                    <td className="text-right font-semibold">{c.points}{c._count.rewards > 0 && <span className="ml-1" title="গিফট দেওয়া বাকি">🎁</span>}</td>
                    <td className="pl-4 text-xs text-gray-500">{dateTime(c.lastOrderAt)}</td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={7} className="p-6 text-center text-gray-500">কোনো কাস্টমার নেই</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex gap-2 text-sm">
            {page > 1 && <Link href={`?${new URLSearchParams({ ...sp, page: String(page - 1) })}`} className="btn-outline py-1">← আগের</Link>}
            {page * 50 < total && <Link href={`?${new URLSearchParams({ ...sp, page: String(page + 1) })}`} className="btn-outline py-1">পরের →</Link>}
          </div>
        </div>
        <div className="space-y-4">
        {pendingGifts.length > 0 && (
          <div className="card border-amber-300 bg-amber-50 p-4">
            <h2 className="mb-2 font-semibold">🎁 গিফট দেওয়া বাকি ({pendingGifts.length})</h2>
            <ul className="space-y-1 text-sm">
              {pendingGifts.map((g) => (
                <li key={g.id}><Link href={`/admin/customers/${g.customer.id}`} className="flex justify-between gap-2 rounded px-1 hover:bg-amber-100"><span>{g.customer.name}</span><span className="text-gray-600">{g.customer.phone}</span></Link></li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-gray-600">পরের অর্ডারের সাথে গিফট পাঠিয়ে কাস্টমারের পেজে &quot;দেওয়া হয়েছে&quot; চাপুন।</p>
          </div>
        )}
        <div className="card h-fit p-4">
          <h2 className="mb-2 font-semibold">জেলা অনুযায়ী কাস্টমার</h2>
          <ul className="max-h-[60vh] space-y-1 overflow-y-auto text-sm">
            {byDistrict.map((d) => (
              <li key={d.district || "-"}>
                <Link href={`/admin/customers?district=${encodeURIComponent(d.district || "")}`} className={`flex justify-between rounded px-1 hover:bg-gray-50 ${sp.district === d.district ? "bg-teal-50 font-semibold" : ""}`}>
                  <span>{d.district || "—"}</span><span>{d._count} জন</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        </div>
      </div>
    </div>
  );
}
