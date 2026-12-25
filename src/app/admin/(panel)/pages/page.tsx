import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getDraftSettings } from "@/lib/draft";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";

export const metadata = { title: "পেজ ও ফুটার" };

export default async function Pages({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("content.edit");
  const sp = await searchParams;
  const [pages, { footer }] = await Promise.all([db.page.findMany({ orderBy: { title: "asc" } }), getDraftSettings("footer")]);
  return (
    // খসড়া বাতিল করলে ফর্মের ঘরগুলো যেন লাইভ মানে ফেরে, তাই key
    <div key={sp.discarded} className="max-w-4xl space-y-6">
      <PageHeader title="পেজ ও ফুটার"><Link href="/admin/pages/new" className="btn-primary text-sm">+ নতুন পেজ</Link></PageHeader>
      <Flash sp={sp} />
      <div className="card divide-y">
        {pages.map((p) => (
          <div key={p.id} className="flex items-center justify-between p-3 text-sm">
            <Link href={`/admin/pages/${p.slug}`} className="font-medium text-teal-800">{p.title}</Link>
            <span className="text-xs text-gray-500">{p.slug === "about" ? "/about" : `/${p.slug}`} {p.showInFooter && "· ফুটারে আছে"}</span>
          </div>
        ))}
      </div>
      <SettingsForm id="footer" settingKey="footer" back="/admin/pages" values={footer} title="ফুটার ও সোশ্যাল মিডিয়া লিংক" description="লিংক খালি রাখলে সেই আইকন দেখাবে না।" fields={[
        { name: "about", label: "ফুটারের ছোট পরিচিতি", type: "textarea", rows: 2 },
        { name: "aboutEn", label: "ফুটারের ছোট পরিচিতি (English)", type: "textarea", rows: 2 },
        { name: "facebook", label: "Facebook পেজ লিংক", type: "url", placeholder: "https://facebook.com/..." },
        { name: "instagram", label: "Instagram লিংক", type: "url" },
        { name: "youtube", label: "YouTube লিংক", type: "url" },
        { name: "tiktok", label: "TikTok লিংক", type: "url" },
        { name: "whatsapp", label: "WhatsApp নম্বর", placeholder: "01XXXXXXXXX" },
        { name: "copyright", label: "কপিরাইট লেখা" },
        { name: "copyrightEn", label: "কপিরাইট লেখা (English)" },
        { name: "paymentTitle", label: "পেমেন্ট মেথডের শিরোনাম (ফুটারের উপরে)" },
        { name: "paymentTitleEn", label: "পেমেন্ট মেথডের শিরোনাম (English)" },
        { name: "payCod", label: "ক্যাশ অন ডেলিভারি দেখান", type: "checkbox" },
        { name: "payBkash", label: "bKash আইকন দেখান", type: "checkbox" },
        { name: "payNagad", label: "Nagad আইকন দেখান", type: "checkbox" },
        { name: "payRocket", label: "Rocket আইকন দেখান", type: "checkbox" },
        { name: "payUpay", label: "Upay আইকন দেখান", type: "checkbox" },
      ]} />
    </div>
  );
}
