import { requireAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { dateTime } from "@/lib/format";
import { SHEETS_APPS_SCRIPT } from "@/lib/integrations";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";
import { SubmitButton } from "@/components/admin/ui";
import { newCronSecret, runWooOrders, runWooProducts, testSheet } from "@/app/actions/admin/integrations";

export const metadata = { title: "ইন্টিগ্রেশন" };

export default async function Integrations({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("integrations.manage");
  const sp = await searchParams;
  const s = await getSetting("integrations");
  const site = process.env.SITE_URL || "https://আপনার-ডোমেইন";
  const cronUrl = `${site}/api/cron/run?key=${s.cronSecret || "<গোপন-কী>"}`;
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="ইন্টিগ্রেশন ও অটোমেশন" />
      <Flash sp={sp} />

      <div className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold">অটোমেশন (cron)</h2>
        <p className="text-sm text-gray-600">এই লিংকটা প্রতি ঘণ্টায় একবার ডাকা হলে: কুরিয়ারে পাঠানো অর্ডারের স্ট্যাটাস (In Transit / Delivered / Return) নিজে থেকে আপডেট হবে, আর Facebook অ্যাড খরচ (আজ ও গতকাল) চলে আসবে।</p>
        {s.cronSecret ? (
          <>
            <code className="block break-all rounded bg-gray-100 p-2 text-xs">{cronUrl}</code>
            <p className="text-xs text-gray-500">
              <b>Hostinger hPanel:</b> Advanced &gt; Cron Jobs &gt; Custom → <code>curl -s &quot;{cronUrl}&quot;</code>, প্রতি ঘণ্টায় (0 * * * *)।<br />
              <b>VPS:</b> <code>crontab -e</code> → <code>0 * * * * curl -s &quot;{cronUrl}&quot; &gt;/dev/null</code>
            </p>
            <p className="text-xs text-gray-500">শেষবার চলেছে: {s.lastCron ? dateTime(s.lastCron) : "এখনো না"}</p>
          </>
        ) : (
          <p className="text-sm text-amber-700">আগে একটা গোপন কী তৈরি করুন।</p>
        )}
        <form action={newCronSecret}><SubmitButton className="btn-outline text-sm">{s.cronSecret ? "নতুন গোপন কী (পুরোনো লিংক বন্ধ হবে)" : "গোপন কী তৈরি করুন"}</SubmitButton></form>
        <SettingsForm settingKey="integrations" back="/admin/integrations" values={s} fields={[
          { name: "cronCourierSync", label: "অটো কুরিয়ার স্ট্যাটাস সিঙ্ক", type: "checkbox" },
          { name: "cronAdSync", label: "অটো Facebook অ্যাড খরচ সিঙ্ক", type: "checkbox" },
        ]} />
      </div>

      <div className="space-y-3">
        <SettingsForm settingKey="integrations" back="/admin/integrations" values={s} title="Google Sheets — নতুন অর্ডার অটো শিটে" description={<>
          <ol className="list-decimal space-y-1 pl-5">
            <li>একটা নতুন Google Sheet খুলুন → Extensions &gt; Apps Script।</li>
            <li>নিচের কোডটা পেস্ট করে সেভ করুন।</li>
            <li>Deploy &gt; New deployment &gt; Web app → Execute as: Me, Who has access: Anyone → Deploy।</li>
            <li>যে Web app URL দেবে সেটা এখানে বসিয়ে চালু করুন।</li>
          </ol>
          <pre className="mt-2 max-h-48 overflow-auto rounded bg-gray-900 p-3 text-xs text-gray-100">{SHEETS_APPS_SCRIPT}</pre>
        </>} fields={[
          { name: "sheetsEnabled", label: "নতুন অর্ডার Google Sheet-এ পাঠান", type: "checkbox" },
          { name: "sheetsWebhookUrl", label: "Apps Script Web App URL", placeholder: "https://script.google.com/macros/s/.../exec" },
        ]} />
        <form action={testSheet}><SubmitButton className="btn-outline text-sm">শেষ অর্ডারটা দিয়ে টেস্ট করুন</SubmitButton></form>
      </div>

      <div className="space-y-3">
        <SettingsForm settingKey="integrations" back="/admin/integrations" values={s} title="WooCommerce থেকে ইমপোর্ট" description="আগের WordPress/WooCommerce সাইটের প্রোডাক্ট (ছবি, দাম, স্টক, ক্যাটাগরি, কালার/সাইজ) আর পুরোনো অর্ডার এক ক্লিকে এখানে আনুন। WooCommerce > Settings > Advanced > REST API > Add key (Read পারমিশন) থেকে কী নিন। একই জিনিস দুবার ইমপোর্ট করলে ডুপ্লিকেট হয় না।" fields={[
          { name: "wooUrl", label: "WooCommerce সাইটের লিংক", placeholder: "https://oldshop.com" },
          { name: "wooKey", label: "Consumer Key", placeholder: "ck_..." },
          { name: "wooSecret", label: "Consumer Secret", type: "password" },
        ]} />
        {s.wooUrl && s.wooKey && (
          <div className="flex flex-wrap gap-2">
            <form action={runWooProducts}><SubmitButton className="btn-primary text-sm">প্রোডাক্ট ইমপোর্ট করুন</SubmitButton></form>
            <form action={runWooOrders}><SubmitButton className="btn-outline text-sm">পুরোনো অর্ডার ইমপোর্ট করুন</SubmitButton></form>
          </div>
        )}
        <p className="text-xs text-gray-500">অর্ডার ইমপোর্টে স্টক কমে না, শুধু হিসাব আর কাস্টমার লিস্টে যোগ হয়। অনেক প্রোডাক্ট/ছবি থাকলে কয়েক মিনিট লাগতে পারে।</p>
      </div>
    </div>
  );
}
