import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { SubmitButton } from "@/components/admin/ui";
import { addBlock, removeBlock } from "@/app/actions/admin/commerce";

export const metadata = { title: "ফেক অর্ডার ব্লক" };

export default async function Blocklist({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("blocklist.edit");
  const sp = await searchParams;
  const list = await db.blockedEntry.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="max-w-4xl">
      <PageHeader title="ফেক অর্ডার ব্লক (মোবাইল ও IP)" />
      <Flash sp={sp} />
      <p className="mb-4 text-sm text-gray-600">ব্লক করা নম্বর বা IP থেকে অর্ডার করলে অর্ডার নেওয়া হবে না, কাস্টমারকে কল করতে বলা হবে। অর্ডারের পেজ থেকেও এক ক্লিকে ব্লক করা যায়। এছাড়া সেটিংসে একই নম্বর/IP থেকে দিনে সর্বোচ্চ অর্ডারের সীমা দেওয়া আছে।</p>
      <form action={addBlock} className="card mb-4 flex flex-wrap gap-2 p-4">
        <select name="type" className="input w-auto"><option value="PHONE">মোবাইল নম্বর</option><option value="IP">IP অ্যাড্রেস</option></select>
        <input name="value" required placeholder="01XXXXXXXXX বা IP" className="input max-w-56" />
        <input name="reason" placeholder="কারণ (ঐচ্ছিক)" className="input max-w-72" />
        <SubmitButton>ব্লক করুন</SubmitButton>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="p-3">ধরন</th><th>মান</th><th>কারণ</th><th>তারিখ</th><th></th></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.id} className="border-t border-gray-100">
                <td className="p-3">{b.type === "PHONE" ? "মোবাইল" : "IP"}</td><td className="font-mono">{b.value}</td><td>{b.reason}</td><td className="text-xs text-gray-500">{dateTime(b.createdAt)}</td>
                <td><form action={removeBlock}><input type="hidden" name="id" value={b.id} /><button className="text-xs text-teal-700">আনব্লক</button></form></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={5} className="p-6 text-center text-gray-500">কিছু ব্লক করা নেই</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
