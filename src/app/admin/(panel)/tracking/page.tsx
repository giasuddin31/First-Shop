import { requireAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";

export const metadata = { title: "ট্র্যাকিং" };

export default async function Tracking({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("tracking.edit");
  const sp = await searchParams;
  const t = await getSetting("tracking");
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="ট্র্যাকিং ম্যানেজমেন্ট" />
      <Flash sp={sp} />
      <div className="card p-4 text-sm text-gray-700">
        <p className="mb-2 font-semibold">যে ইভেন্টগুলো নিজে থেকে যায়</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          <li>✓ PageView — প্রতিটা পেজ</li><li>✓ ViewContent — প্রোডাক্ট/ক্যাটাগরি/ল্যান্ডিং</li>
          <li>✓ AddToCart — কার্টে যোগ/Order Now</li><li>✓ InitiateCheckout — চেকআউট খোলা</li>
          <li>✓ Purchase — থ্যাংক-ইউ পেজ</li><li>○ AddPaymentInfo — অনলাইন পেমেন্ট চালু হলে</li>
        </ul>
        <p className="mt-2">প্রতিটা ইভেন্ট ব্রাউজার Pixel আর সার্ভার (Conversions API) — দুই জায়গা থেকেই একই Event ID দিয়ে যায়, তাই Facebook ডুপ্লিকেট গোনে না। GTM ব্যবহার করলে dataLayer-এ GA4 ecommerce ইভেন্ট (view_item, add_to_cart, begin_checkout, purchase) পাবেন।</p>
        <p className="mt-2">TikTok Pixel ID ও Access Token দিলে একই ইভেন্টগুলো TikTok-এও ব্রাউজার ও সার্ভার (Events API) দুদিক থেকে যায় — Purchase যায় &quot;CompletePayment&quot; নামে।</p>
        <p className="mt-2 text-amber-700">সতর্কতা: GTM-এর ভেতরেও Facebook Pixel বসালে এখানে Pixel ID দেবেন না — নাহলে ইভেন্ট দুবার যাবে।</p>
      </div>
      <SettingsForm
        settingKey="tracking"
        back="/admin/tracking"
        values={t}
        title="Facebook, TikTok ও Google"
        fields={[
          { name: "fbPixelId", label: "Pixel ID", placeholder: "যেমন 1234567890123456", hint: "Events Manager > Data Sources থেকে" },
          { name: "fbCapiToken", label: "Conversions API Access Token", type: "password", hint: "Events Manager > Settings > Conversions API > Generate access token" },
          { name: "fbTestEventCode", label: "Test Event Code (টেস্টের সময় শুধু)", placeholder: "TEST12345", hint: "টেস্ট শেষ হলে অবশ্যই খালি করে দিন" },
          { name: "ga4Id", label: "Google Analytics 4 — Measurement ID", placeholder: "G-XXXXXXXXXX" },
          { name: "ga4ApiSecret", label: "GA4 Measurement Protocol API Secret (সার্ভার-সাইড Purchase)", type: "password", hint: "GA4 Admin > Data Streams > Measurement Protocol API secrets" },
          { name: "gtmId", label: "Google Tag Manager ID", placeholder: "GTM-XXXXXXX" },
          { name: "tiktokPixelId", label: "TikTok Pixel ID", placeholder: "যেমন C4ABCDEFGHIJ1234567", hint: "TikTok Ads Manager > Assets > Events > Web Events থেকে" },
          { name: "tiktokAccessToken", label: "TikTok Events API Access Token (সার্ভার-সাইড)", type: "password", hint: "Pixel-এর Settings > Events API > Generate Access Token" },
          { name: "tiktokTestCode", label: "TikTok Test Event Code (টেস্টের সময় শুধু)", hint: "টেস্ট শেষ হলে খালি করে দিন" },
          { name: "customHead", label: "অন্যান্য কোড — <head> এ (Search Console ইত্যাদি)", type: "code", rows: 5 },
          { name: "customBody", label: "অন্যান্য কোড — <body> এর শেষে", type: "code", rows: 4 },
        ]}
      />
    </div>
  );
}
