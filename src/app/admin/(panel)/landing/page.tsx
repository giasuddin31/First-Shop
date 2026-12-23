import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { SubmitButton } from "@/components/admin/ui";
import { createLanding } from "@/app/actions/admin/landing";

export const metadata = { title: "ল্যান্ডিং পেজ" };

export default async function Landings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("landing.edit");
  const sp = await searchParams;
  const list = await db.landingPage.findMany({ orderBy: { updatedAt: "desc" }, include: { _count: { select: { orders: true, products: true } } } });
  return (
    <div className="max-w-5xl">
      <PageHeader title="ল্যান্ডিং পেজ" />
      <Flash sp={sp} />
      <div className="card mb-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="p-3">নাম</th><th>লিংক</th><th>প্রোডাক্ট</th><th>অর্ডার</th><th>অবস্থা</th><th>আপডেট</th></tr></thead>
          <tbody>
            {list.map((l) => (
              <tr key={l.id} className="border-t border-gray-100">
                <td className="p-3"><Link href={`/admin/landing/${l.id}`} className="font-medium text-teal-800">{l.title}</Link></td>
                <td><Link href={`/lp/${l.slug}`} target="_blank" className="text-xs text-gray-600">/lp/{l.slug}</Link></td>
                <td>{l._count.products}</td>
                <td>{l._count.orders}</td>
                <td>{l.published ? <span className="text-green-700">পাবলিশড</span> : <span className="text-gray-500">ড্রাফট</span>}</td>
                <td className="text-xs text-gray-500">{dateTime(l.updatedAt)}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="p-6 text-center text-gray-500">এখনো কোনো ল্যান্ডিং পেজ নেই</td></tr>}
          </tbody>
        </table>
      </div>

      <form action={createLanding} className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold">নতুন ল্যান্ডিং পেজ</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-600">
          <li>Claude-এ ল্যান্ডিং পেজ ডিজাইন করে HTML কোড কপি করুন (অর্ডার বাটনের লিংক <code className="rounded bg-gray-100 px-1">#order</code> রাখতে বলুন, আর Tailwind/Bootstrap ছাড়া সাধারণ CSS দিতে বলুন)।</li>
          <li>নিচের বক্সে পেস্ট করে &quot;তৈরি করুন&quot; চাপুন।</li>
          <li>এরপর ভিজুয়াল এডিটরে লেখা/ছবি বদলান, প্রোডাক্ট বাছাই করুন, পাবলিশ করুন। চেকআউট নিজে থেকেই নিচে যুক্ত হবে।</li>
        </ol>
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="title" required placeholder="ল্যান্ডিং-এর নাম (যেমন: শীতের জ্যাকেট অফার)" className="input" />
          <input name="slug" placeholder="URL (ঐচ্ছিক, যেমন winter-jacket)" className="input" />
        </div>
        <textarea name="html" rows={10} placeholder="এখানে HTML পেস্ট করুন (খালি রাখলে একটি নমুনা টেমপ্লেট দিয়ে শুরু হবে)" className="input font-mono text-xs" />
        <SubmitButton>তৈরি করুন</SubmitButton>
      </form>
    </div>
  );
}
