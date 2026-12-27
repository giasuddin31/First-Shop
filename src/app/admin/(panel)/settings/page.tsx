import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { getDraftSettings } from "@/lib/draft";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";

export const metadata = { title: "সেটিংস" };

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("settings.edit");
  const sp = await searchParams;
  const [{ general }, s] = await Promise.all([getDraftSettings("general"), getSettings("checkout", "notifications", "courier", "rewards", "app")]);
  return (
    // খসড়া বাতিল করলে ফর্মের ঘরগুলো যেন লাইভ মানে ফেরে, তাই key
    <div key={sp.discarded} className="max-w-3xl space-y-6">
      <PageHeader title="সেটিংস"><Link href="/admin/theme" className="btn-outline text-sm">হেডার-ফুটারের কালার থিম →</Link></PageHeader>
      <Flash sp={sp} />
      <SettingsForm id="general" settingKey="general" back="/admin/settings" values={general} title="সাইট ও যোগাযোগ" description="এই অংশ হোমপেজে দেখা যায়, তাই সেভ করলে আগে খসড়ায় জমা হয়।" fields={[
        { name: "siteName", label: "সাইটের নাম / ব্র্যান্ড" },
        { name: "tagline", label: "ট্যাগলাইন" },
        { name: "taglineEn", label: "ট্যাগলাইন (English)", hint: "ইংরেজির ঘরগুলো খালি রাখলে কাস্টমার ইংরেজিতে দেখলেও বাংলাটাই দেখাবে" },
        { name: "logo", label: "লোগো", type: "image" },
        { name: "favicon", label: "ফেভিকন (ব্রাউজার ট্যাবের ছোট আইকন)", type: "image" },
        { name: "primaryColor", label: "ব্র্যান্ড কালার", type: "color" },
        { name: "accentColor", label: "অর্ডার বাটনের কালার", type: "color" },
        { name: "backgroundColor", label: "পেজের ব্যাকগ্রাউন্ড কালার", type: "color" },
        { name: "announcement", label: "উপরের ঘোষণা বার (খালি রাখলে দেখাবে না)" },
        { name: "announcementEn", label: "উপরের ঘোষণা বার (English)" },
        { name: "headerButtonText", label: "হেডারের অর্ডার বাটনের লেখা" },
        { name: "headerButtonTextEn", label: "হেডারের অর্ডার বাটনের লেখা (English)" },
        { name: "headerButtonLink", label: "হেডারের অর্ডার বাটনের লিংক", placeholder: "/shop বা /lp/offer" },
        { name: "phone", label: "ফোন" },
        { name: "whatsapp", label: "WhatsApp নম্বর (খালি রাখলে ভাসমান বাটন দেখাবে না)" },
        { name: "email", label: "ইমেইল" },
        { name: "address", label: "ঠিকানা", type: "textarea", rows: 2 },
        { name: "addressEn", label: "ঠিকানা (English — বাংলায় লেখা থাকলে)", type: "textarea", rows: 2 },
        { name: "mapEmbedUrl", label: "গুগল ম্যাপ embed লিংক", hint: "Google Maps-এ লোকেশন খুলে Share > Embed a map থেকে src=\"...\" অংশের লিংকটি দিন" },
      ]} />
      <SettingsForm id="checkout" settingKey="checkout" back="/admin/settings" values={s.checkout} title="চেকআউট ও ফেক অর্ডার সুরক্ষা" fields={[
        { name: "title", label: "চেকআউট ফর্মের শিরোনাম" },
        { name: "titleEn", label: "চেকআউট ফর্মের শিরোনাম (English)" },
        { name: "buttonText", label: "অর্ডার বাটনের লেখা" },
        { name: "buttonTextEn", label: "অর্ডার বাটনের লেখা (English)" },
        { name: "note", label: "পেমেন্টের নিচের লেখা" },
        { name: "noteEn", label: "পেমেন্টের নিচের লেখা (English)" },
        { name: "onlinePayment", label: "অনলাইন পেমেন্ট (bKash/Nagad/Rocket/কার্ড — SSLCommerz) চালু", type: "checkbox", hint: "সার্ভারের .env-এ SSLCOMMERZ_STORE_ID আর SSLCOMMERZ_STORE_PASSWORD দেওয়া থাকলেই চেকআউটে দেখাবে" },
        { name: "onlineNote", label: "অনলাইন পেমেন্টের নিচের লেখা" },
        { name: "onlineNoteEn", label: "অনলাইন পেমেন্টের নিচের লেখা (English)" },
        { name: "advanceEnabled", label: "সব অর্ডারে অগ্রিম ডেলিভারি চার্জ নিন", type: "checkbox", hint: "শুধু কিছু ল্যান্ডিং পেজে নিতে চাইলে এটা বন্ধ রেখে সেই ল্যান্ডিং-এর \"প্রোডাক্ট ও সেটিংস\" ট্যাবে চালু করুন। নিচে bKash/Nagad নম্বর (বা SSLCommerz) না থাকলে অগ্রিম চাওয়া হবে না।" },
        { name: "advanceAmount", label: "অগ্রিম কত টাকা", type: "number", hint: "০ দিলে ডেলিভারি চার্জের সমান" },
        { name: "bkashNumber", label: "অগ্রিম নেওয়ার bKash নম্বর (Send Money / Payment)", placeholder: "01XXXXXXXXX" },
        { name: "nagadNumber", label: "অগ্রিম নেওয়ার Nagad নম্বর", placeholder: "01XXXXXXXXX" },
        { name: "advanceNote", label: "অগ্রিমের নিচের লেখা" },
        { name: "advanceNoteEn", label: "অগ্রিমের নিচের লেখা (English)" },
        { name: "thankYouText", label: "থ্যাংক-ইউ পেজের লেখা", type: "textarea", rows: 2 },
        { name: "thankYouTextEn", label: "থ্যাংক-ইউ পেজের লেখা (English)", type: "textarea", rows: 2 },
        { name: "maxOrdersPerPhoneDay", label: "একই মোবাইল থেকে ২৪ ঘণ্টায় সর্বোচ্চ অর্ডার", type: "number", hint: "০ দিলে কোনো সীমা থাকবে না" },
        { name: "maxOrdersPerIpDay", label: "একই IP থেকে ২৪ ঘণ্টায় সর্বোচ্চ অর্ডার", type: "number" },
      ]} />
      <SettingsForm settingKey="rewards" back="/admin/settings" values={s.rewards} title="পয়েন্ট ও গিফট" description="প্রোডাক্টে দেওয়া পয়েন্ট অর্ডার ডেলিভারি হলে কাস্টমারের অ্যাকাউন্টে জমা হয়। নির্দিষ্ট পয়েন্ট হলেই নিজে থেকে গিফট তৈরি হয় — কাস্টমার পেজে দেখা যাবে কাকে দেওয়া বাকি।" fields={[
        { name: "enabled", label: "পয়েন্ট সিস্টেম চালু", type: "checkbox" },
        { name: "threshold", label: "কত পয়েন্ট হলে গিফট", type: "number" },
        { name: "giftName", label: "গিফটের নাম" },
        { name: "giftNameEn", label: "গিফটের নাম (English)" },
        { name: "note", label: "কাস্টমারকে দেখানো লেখা", type: "textarea" },
        { name: "noteEn", label: "কাস্টমারকে দেখানো লেখা (English)", type: "textarea" },
      ]} />
      <SettingsForm id="app" settingKey="app" back="/admin/settings" values={s.app} title="Android অ্যাপ (Play Store)" description="অ্যাপ আর সাইট যে একই মালিকের, সেটা Google এই কোড দিয়ে মিলিয়ে দেখে। না দিলে অ্যাপের উপরে ব্রাউজারের ঠিকানা দেখা যায়।" fields={[
        { name: "certSha256", label: "SHA-256 certificate fingerprint", type: "textarea", rows: 3, placeholder: "AB:CD:12:...", hint: "Play Console-এর App signing পাতা থেকে কপি করুন। একাধিক হলে আলাদা লাইনে দিন।" },
      ]} />
      <SettingsForm settingKey="courier" back="/admin/settings" values={s.courier} title="কুরিয়ার (Steadfast / Pathao / RedX / Paperfly / eCourier / CarryBee)" description={<>API দিলে অর্ডার পেজ থেকে এক ক্লিকে পার্সেল বুক হবে, কুরিয়ারের স্ট্যাটাস (ডেলিভারড/রিটার্ন) নিজে থেকে অর্ডারে আসবে, আর কাস্টমারের আগের ডেলিভারি রেকর্ড দেখা যাবে। Steadfast webhook URL: <code>/api/courier/steadfast</code></>} fields={[
        { name: "steadfastEnabled", label: "Steadfast চালু", type: "checkbox" },
        { name: "steadfastApiKey", label: "Steadfast API Key", type: "password", hint: "portal.packzy.com > Settings > API থেকে" },
        { name: "steadfastSecretKey", label: "Steadfast Secret Key", type: "password" },
        { name: "steadfastWebhookToken", label: "Steadfast Webhook Bearer Token (নিজে একটা লম্বা গোপন শব্দ দিন, একই জিনিস Steadfast প্যানেলেও দিন)", type: "password" },
        { name: "pathaoEnabled", label: "Pathao চালু", type: "checkbox" },
        { name: "pathaoSandbox", label: "Pathao টেস্ট মোড (Sandbox)", type: "checkbox" },
        { name: "pathaoClientId", label: "Pathao Client ID", hint: "merchant.pathao.com > Developer's API থেকে" },
        { name: "pathaoClientSecret", label: "Pathao Client Secret", type: "password" },
        { name: "pathaoUsername", label: "Pathao মার্চেন্ট ইমেইল" },
        { name: "pathaoPassword", label: "Pathao মার্চেন্ট পাসওয়ার্ড", type: "password" },
        { name: "pathaoStoreId", label: "Pathao Store ID" },
        { name: "pathaoItemWeight", label: "ডিফল্ট পার্সেল ওজন (কেজি)", type: "number" },
        { name: "redxEnabled", label: "RedX চালু", type: "checkbox" },
        { name: "redxSandbox", label: "RedX টেস্ট মোড (Sandbox)", type: "checkbox" },
        { name: "redxToken", label: "RedX API Access Token", type: "password", hint: "RedX মার্চেন্ট প্যানেল > Developer API থেকে" },
        { name: "redxDefaultAreaId", label: "RedX ডিফল্ট ডেলিভারি এরিয়া আইডি (জেলা দিয়ে এরিয়া না মিললে)" },
        { name: "redxDefaultAreaName", label: "RedX ডিফল্ট এরিয়ার নাম" },
        { name: "redxPickupStoreId", label: "RedX পিকআপ স্টোর আইডি (ঐচ্ছিক)" },
        { name: "paperflyEnabled", label: "Paperfly চালু", type: "checkbox" },
        { name: "paperflySandbox", label: "Paperfly টেস্ট মোড (Sandbox)", type: "checkbox" },
        { name: "paperflyUsername", label: "Paperfly ইউজারনেম" },
        { name: "paperflyPassword", label: "Paperfly পাসওয়ার্ড", type: "password" },
        { name: "paperflyKey", label: "Paperfly Key", type: "password", hint: "Paperfly-এর অ্যাকাউন্ট ম্যানেজারের কাছ থেকে API অ্যাক্সেস নিন" },
        { name: "paperflyPickupName", label: "Paperfly পিকআপ: দোকানের নাম" },
        { name: "paperflyPickupAddress", label: "Paperfly পিকআপ: ঠিকানা" },
        { name: "paperflyPickupThana", label: "Paperfly পিকআপ: থানা" },
        { name: "paperflyPickupDistrict", label: "Paperfly পিকআপ: জেলা" },
        { name: "paperflyPickupPhone", label: "Paperfly পিকআপ: ফোন" },
        { name: "ecourierEnabled", label: "eCourier চালু", type: "checkbox" },
        { name: "ecourierSandbox", label: "eCourier টেস্ট মোড (Staging)", type: "checkbox" },
        { name: "ecourierApiKey", label: "eCourier API-KEY", type: "password" },
        { name: "ecourierApiSecret", label: "eCourier API-SECRET", type: "password" },
        { name: "ecourierUserId", label: "eCourier USER-ID" },
        { name: "ecourierPackageCode", label: "eCourier Package Code", hint: "eCourier প্যানেলের প্যাকেজ লিস্ট থেকে (যেমন #2416)" },
        { name: "carrybeeEnabled", label: "CarryBee চালু", type: "checkbox", hint: "CarryBee-এর API ডকুমেন্ট পাবলিক না — merchant.carrybee.com থেকে Client ID, Secret, Context নিন আর CarryBee সাপোর্ট থেকে API ডক চেয়ে নিন। কী এখানে সেভ রাখা যায়; ডক পেলে এক ক্লিক বুকিং চালু হবে। ততদিন অর্ডারের CSV দিয়ে বাল্ক আপলোড করুন।" },
        { name: "carrybeeClientId", label: "CarryBee Client ID" },
        { name: "carrybeeClientSecret", label: "CarryBee Client Secret", type: "password" },
        { name: "carrybeeClientContext", label: "CarryBee Client Context", type: "password" },
        { name: "carrybeeStoreId", label: "CarryBee Store ID" },
        { name: "fraudCheckEnabled", label: "অর্ডার খুললেই কুরিয়ার ফ্রড চেক নিজে থেকে চালাও", type: "checkbox", hint: "বন্ধ থাকলে অর্ডার পেজে 'চেক করুন' চাপলে চেক হবে। Steadfast-এ ফ্রড চেকের সংখ্যা সীমিত, তাই একই নম্বরের ফলাফল ৭ দিন সেভ থাকে।" },
      ]} />
      <SettingsForm settingKey="notifications" back="/admin/settings" values={s.notifications} title="SMS, OTP ও ইমেইল নোটিফিকেশন" description="ডিফল্টভাবে বন্ধ। যেকোনো বাংলাদেশি SMS কোম্পানির (BulkSMSBD, SSL Wireless, Alpha SMS ইত্যাদি) API লিংক দিয়ে চালু করতে পারবেন।" fields={[
        { name: "smsEnabled", label: "SMS চালু (অর্ডার হলে কাস্টমারকে কনফার্মেশন SMS)", type: "checkbox" },
        { name: "smsApiUrl", label: "SMS API লিংক", placeholder: "https://bulksmsbd.net/api/smsapi?api_key={key}&type=text&number={number}&senderid={sender}&message={message}", hint: "{key}, {sender}, {number}, {message} — এগুলো নিজে থেকে বসবে" },
        { name: "smsApiKey", label: "API Key", type: "password" },
        { name: "smsSenderId", label: "Sender ID" },
        { name: "smsCustomerTemplate", label: "কাস্টমারের SMS", type: "textarea", rows: 2, hint: "{name} = নাম, {order} = অর্ডার নম্বর, {total} = মোট টাকা" },
        { name: "smsAdminPhone", label: "নতুন অর্ডারের SMS অ্যাডমিনকেও পাঠান (নম্বর)" },
        { name: "smsOnConfirm", label: "অর্ডার কনফার্ম করলে কাস্টমারকে SMS", type: "checkbox" },
        { name: "smsConfirmTemplate", label: "কনফার্মের SMS", type: "textarea", rows: 2 },
        { name: "smsOnShipped", label: "কুরিয়ারে পাঠালে কাস্টমারকে SMS", type: "checkbox" },
        { name: "smsShippedTemplate", label: "কুরিয়ারে পাঠানোর SMS", type: "textarea", rows: 2, hint: "{courier} = কুরিয়ারের নাম, {tracking} = ট্র্যাকিং নম্বর" },
        { name: "smsOnDelivered", label: "ডেলিভারি হলে কাস্টমারকে SMS", type: "checkbox" },
        { name: "smsDeliveredTemplate", label: "ডেলিভারির SMS", type: "textarea", rows: 2 },
        { name: "otpEnabled", label: "অর্ডারের আগে ফোনে OTP দিয়ে নম্বর যাচাই", type: "checkbox", hint: "চালু করলে চেকআউটে কাস্টমারের মোবাইলে ৪ সংখ্যার কোড যাবে, কোড না দিলে অর্ডার হবে না। প্রতিটা OTP-তে একটা SMS খরচ হয়।" },
        { name: "otpSkipKnown", label: "আগে ডেলিভারি পাওয়া কাস্টমারের OTP লাগবে না", type: "checkbox" },
        { name: "otpTemplate", label: "OTP SMS", type: "textarea", rows: 2, hint: "{code} = কোড" },
        { name: "emailEnabled", label: "নতুন অর্ডারে অ্যাডমিনকে ইমেইল পাঠান", type: "checkbox" },
        { name: "emailTo", label: "কোন ইমেইলে যাবে" },
        { name: "smtpHost", label: "SMTP হোস্ট", placeholder: "smtp.gmail.com" },
        { name: "smtpPort", label: "SMTP পোর্ট", type: "number" },
        { name: "smtpUser", label: "SMTP ইউজার (ইমেইল)" },
        { name: "smtpPass", label: "SMTP পাসওয়ার্ড / App Password", type: "password" },
      ]} />
    </div>
  );
}
