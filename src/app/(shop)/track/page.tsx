import TrackForm from "@/components/shop/TrackForm";
import { getSetting } from "@/lib/settings";
import { getLang } from "@/lib/i18n/server";
import { makeT } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: makeT(await getLang())("অর্ডার ট্র্যাক"), alternates: { canonical: "/track" } };
}

export default async function TrackPage() {
  const t = makeT(await getLang());
  const { phone } = await getSetting("general");
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="mb-1 text-2xl font-bold">{t("অর্ডার ট্র্যাক")}</h1>
      <p className="mb-5 text-sm text-gray-600">{t("অর্ডার নম্বর আর মোবাইল নম্বর দিলেই অর্ডার কোথায় আছে দেখতে পাবেন।")}</p>
      <TrackForm />
      {phone && <p className="mt-6 text-center text-sm text-gray-600">{t("যেকোনো প্রয়োজনে কল করুন")}: <a href={`tel:${phone}`} className="font-semibold text-brand">{phone}</a></p>}
    </div>
  );
}
