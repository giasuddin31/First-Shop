import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { taka, dateTime } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { waLink } from "@/components/shop/SocialIcon";

export const metadata = { title: "অ্যাবান্ডনড চেকআউট" };

export default async function Abandoned({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireAdmin("customers.view");
  const sp = await searchParams;
  const showRecovered = sp.show === "recovered";
  const list = await db.abandonedCheckout.findMany({ where: { recovered: showRecovered }, orderBy: { updatedAt: "desc" }, take: 200 });
  return (
    <div>
      <PageHeader title="অ্যাবান্ডনড চেকআউট">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        {can(u.permissions, "customers.export") && <a href="/api/admin/export/abandoned" className="btn-outline text-sm">এক্সপোর্ট (CSV)</a>}
      </PageHeader>
      <Flash sp={sp} />
      <p className="mb-3 text-sm text-gray-600">যারা চেকআউট ফর্মে মোবাইল নম্বর দিয়েছে কিন্তু অর্ডার শেষ করেনি। ফোন বা WhatsApp করে অর্ডার নিশ্চিত করতে পারেন। পরে অর্ডার করলে নিজে থেকে &quot;রিকভার্ড&quot; হয়ে যায়।</p>
      <div className="mb-3 flex gap-2 text-sm">
        <Link href="/admin/abandoned" className={`rounded-full border px-3 py-1 ${!showRecovered ? "border-teal-700 bg-teal-700 text-white" : "bg-white"}`}>অর্ডার করেনি</Link>
        <Link href="/admin/abandoned?show=recovered" className={`rounded-full border px-3 py-1 ${showRecovered ? "border-teal-700 bg-teal-700 text-white" : "bg-white"}`}>পরে অর্ডার করেছে</Link>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="p-3">কাস্টমার</th><th>ঠিকানা</th><th>কার্ট</th><th className="text-right">মূল্য</th><th className="pl-4">সময়</th><th></th></tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id} className="border-t border-gray-100 align-top">
                <td className="p-3"><div className="font-medium">{a.name || "—"}</div><div>{a.phone}</div></td>
                <td className="py-3 text-xs">{a.address}{a.district && `, ${a.district}`}</td>
                <td className="py-3 text-xs">{(a.cart as { name: string; quantity: number }[]).map((c, i) => <div key={i}>{c.name} × {c.quantity}</div>)}<div className="text-gray-400">{a.source}</div></td>
                <td className="py-3 text-right">{taka(a.total)}</td>
                <td className="py-3 pl-4 text-xs text-gray-500">{dateTime(a.updatedAt)}</td>
                <td className="py-3">{a.phone && <div className="flex gap-2 text-xs"><a href={`tel:${a.phone}`} className="text-teal-700">কল</a><a href={waLink(a.phone)} target="_blank" rel="noopener noreferrer" className="text-green-700">WhatsApp</a></div>}
                  {!showRecovered && can(u.permissions, "orders.edit") && <Link href={`/admin/orders/new?abandoned=${a.id}`} className="mt-2 inline-block rounded bg-teal-700 px-2 py-1 text-xs text-white">অর্ডার তৈরি করুন</Link>}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="p-6 text-center text-gray-500">কিছু নেই</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
