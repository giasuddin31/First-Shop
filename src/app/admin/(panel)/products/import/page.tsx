import Link from "next/link";
import { Download } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { IMPORT_COLUMNS } from "@/lib/product-import";
import { PageHeader } from "@/components/admin/Flash";
import ImportForm from "@/components/admin/ImportForm";

export const metadata = { title: "Excel থেকে প্রোডাক্ট ইমপোর্ট" };

export default async function ImportPage() {
  await requireAdmin("products.edit");
  return (
    <div className="max-w-4xl">
      <PageHeader title="Excel থেকে প্রোডাক্ট ইমপোর্ট">
        <Link href="/admin/products" className="btn-outline text-sm">← প্রোডাক্ট</Link>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href={`/api/admin/export/product-template`} className="btn-outline text-sm"><Download size={15} /> নমুনা ফাইল</a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href={`/api/admin/export/products`} className="btn-outline text-sm"><Download size={15} /> সব প্রোডাক্ট ডাউনলোড</a>
      </PageHeader>
      <p className="mb-4 text-sm text-gray-600">
        একসাথে অনেক প্রোডাক্ট যোগ বা দাম/স্টক আপডেট করুন। একই ফাইল আবার আপলোড করলে ডুপ্লিকেট হয় না — আগের প্রোডাক্টটাই আপডেট হয়
        (SKU দিলে SKU দিয়ে, না দিলে নাম + ইউনিট দিয়ে মেলানো হয়)। দাম বদলাতে &quot;সব প্রোডাক্ট ডাউনলোড&quot; করে Excel-এ বদলে আবার আপলোড করুন।
      </p>
      <ImportForm />
      <div className="card mt-6 overflow-x-auto p-5">
        <h2 className="mb-2 font-semibold">কলামগুলো (প্রথম সারিতে নাম, ক্রম যেকোনো)</h2>
        <table className="w-full text-sm">
          <tbody>
            {IMPORT_COLUMNS.map((c) => (
              <tr key={c.key} className="border-t border-gray-100">
                <td className="whitespace-nowrap py-1.5 pr-4 font-medium">{c.label}{"required" in c && c.required && <span className="text-red-600"> *</span>}</td>
                <td className="py-1.5 text-gray-600">{c.hint}<span className="block text-xs text-gray-400">ইংরেজিতেও চলবে: {c.aliases.slice(0, 3).join(", ")}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
