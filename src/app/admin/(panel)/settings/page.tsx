import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SettingsForm from "@/components/admin/SettingsForm";

export const metadata = { title: "সেটিংস" };

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("settings.edit");
  const sp = await searchParams;
  const s = await getSettings("general", "checkout", "notifications", "courier", "rewards");
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="সেটিংস" />
      <Flash sp={sp} />
      <SettingsForm settingKey="general" back="/admin/settings" values={s.general} title="সাইট ও যোগাযোগ" fields={[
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
      <SettingsForm settingKey="checkout" back="/admin/settings" values={s.checkout} title="চেকআউট ও ফেক অর্ডার সুরক্ষা" fields={[
        { name: "title", label: "চেকআউট ফর্মের শিরোনাম" },
        { name: "titleEn", label: "চেকআউট ফর্মের শিরোনাম (English)" },
        { name: "buttonText", label: "অর্ডার বাটনের লেখা" },
        { name: "buttonTextEn", label: "অর্ডার বাটনের লেখা (English)" },
        { name: "note", label: "পেমেন্টের নিচের লেখা" },
        { name: "noteEn", label: "পেমেন্টের নিচের লেখা (English)" },
        { name: "onlinePayment", label: "অনলাইন পেমেন্ট (bKash/Nagad/Rocket/কার্ড — SSLCommerz) চালু", type: "checkbox", hint: "সার্ভারের .env-এ SSLCOMMERZ_STORE_ID আর SSLCOMMERZ_STORE_PASSWORD দেওয়া থাকলেই চেকআউটে দেখাবে" },
        { name: "onlineNote", label: "অনলাইন পেমেন্টের নিচের লেখা" },
        { name: "onlineNoteEn", label: "অনলাইন পেমেন্টের নিচের লেখা (English)" },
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
      <SettingsForm settingKey="courier" back="/admin/settings" values={s.courier} title="কুরিয়ার (Steadfast / Pathao)" description={<>API দিলে অর্ডার পেজ থেকে এক ক্লিকে পার্সেল বুক হবে, কুরিয়ারের স্ট্যাটাস (ডেলিভারড/রিটার্ন) নিজে থেকে অর্ডারে আসবে, আর কাস্টমারের আগের ডেলিভারি রেকর্ড দেখা যাবে। Steadfast webhook URL: <code>/api/courier/steadfast</code></>} fields={[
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
        { name: "fraudCheckEnabled", label: "অর্ডার খুললেই কুরিয়ার ফ্রড চেক নিজে থেকে চালাও", type: "checkbox", hint: "বন্ধ থাকলে অর্ডার পেজে 'চেক করুন' চাপলে চেক হবে। Steadfast-এ ফ্রড চেকের সংখ্যা সীমিত, তাই একই নম্বরের ফলাফল ৭ দিন সেভ থাকে।" },
      ]} />
      <SettingsForm settingKey="notifications" back="/admin/settings" values={s.notifications} title="অর্ডার নোটিফিকেশন (SMS / ইমেইল)" description="ডিফল্টভাবে বন্ধ। যেকোনো বাংলাদেশি SMS কোম্পানির (BulkSMSBD, SSL Wireless, Alpha SMS ইত্যাদি) API লিংক দিয়ে চালু করতে পারবেন।" fields={[
        { name: "smsEnabled", label: "কাস্টমারকে অর্ডার কনফার্মেশন SMS পাঠান", type: "checkbox" },
        { name: "smsApiUrl", label: "SMS API লিংক", placeholder: "https://bulksmsbd.net/api/smsapi?api_key={key}&type=text&number={number}&senderid={sender}&message={message}", hint: "{key}, {sender}, {number}, {message} — এগুলো নিজে থেকে বসবে" },
        { name: "smsApiKey", label: "API Key", type: "password" },
        { name: "smsSenderId", label: "Sender ID" },
        { name: "smsCustomerTemplate", label: "কাস্টমারের SMS", type: "textarea", rows: 2, hint: "{name} = নাম, {order} = অর্ডার নম্বর, {total} = মোট টাকা" },
        { name: "smsAdminPhone", label: "নতুন অর্ডারের SMS অ্যাডমিনকেও পাঠান (নম্বর)" },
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
