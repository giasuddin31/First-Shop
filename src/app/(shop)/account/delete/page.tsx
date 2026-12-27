import Link from "next/link";
import { currentCustomer } from "@/lib/customer-auth";
import { getSetting } from "@/lib/settings";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";
import { DeleteAccountForm } from "@/components/shop/AccountForms";
import { waLink } from "@/components/shop/SocialIcon";

export async function generateMetadata() {
  return { title: makeT(await getLang())("অ্যাকাউন্ট ও তথ্য মুছে ফেলা") };
}

/** Google Play-এ "Delete account URL" হিসেবে এই পেজের লিংক দিতে হয় — তাই লগইন ছাড়াও খোলে */
export default async function DeleteAccount({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const lang = await getLang();
  const t = makeT(lang);
  const [{ done }, me, general] = await Promise.all([searchParams, currentCustomer(), getSetting("general").then((g) => localize(lang, g))]);
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">{t("অ্যাকাউন্ট ও তথ্য মুছে ফেলা")}</h1>
      <p className="mt-1 text-sm text-gray-600">{general.siteName}</p>
      {done && !me ? (
        <p className="mt-6 rounded-lg bg-green-50 p-4 text-green-800">{t("আপনার অ্যাকাউন্ট ও ব্যক্তিগত তথ্য মুছে ফেলা হয়েছে।")}</p>
      ) : me ? (
        <section className="card mt-6 p-5">
          <p className="mb-4 text-sm">{t("মোবাইল")}: <b>{me.phone}</b></p>
          <DeleteAccountForm />
        </section>
      ) : (
        <section className="card mt-6 space-y-3 p-5 text-sm">
          <h2 className="text-lg font-semibold">{t("যেভাবে মুছবেন")}</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>{t("মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন।")}</li>
            <li>{t("\"আমার অ্যাকাউন্ট\" পেজের নিচে \"অ্যাকাউন্ট মুছে ফেলুন\" চাপুন।")}</li>
            <li>{t("পাসওয়ার্ড দিয়ে নিশ্চিত করুন। সাথে সাথে মুছে যাবে।")}</li>
          </ol>
          <Link href="/account/login" className="btn-primary inline-flex">{t("লগইন")}</Link>
        </section>
      )}
      <div className="prose-content mt-8 text-sm text-gray-800">
        <h2>{t("কী কী মুছে যাবে")}</h2>
        <p>{t("নাম, ঠিকানা, পাসওয়ার্ড, প্রোফাইল ছবি, পয়েন্ট, গিফট এবং অসম্পূর্ণ চেকআউটের তথ্য।")}</p>
        <h2>{t("কী থাকবে এবং কেন")}</h2>
        <p>{t("শেষ হওয়া অর্ডারের নম্বর, পণ্য, টাকার হিসাব, জেলা ও মোবাইল নম্বর থাকবে। এগুলো ব্যবসার হিসাব রাখতে ও ফেক অর্ডার ঠেকাতে লাগে।")}</p>
        <p>{t("কোনো অর্ডার চলমান থাকলে সেটা ডেলিভারি বা ক্যান্সেল হওয়ার পর মুছতে পারবেন।")}</p>
        <h2>{t("লগইন করতে না পারলে")}</h2>
        <p>
          {t("অর্ডারের সময় দেওয়া মোবাইল নম্বর থেকে আমাদের কল বা WhatsApp করুন, আমরা মুছে দেব।")}{" "}
          {general.phone && <a href={`tel:${general.phone}`} className="text-brand underline">{general.phone}</a>}
          {general.whatsapp && <> · <a href={waLink(general.whatsapp)} target="_blank" rel="noopener noreferrer" className="text-brand underline">WhatsApp</a></>}
          {general.email && <> · <a href={`mailto:${general.email}`} className="text-brand underline">{general.email}</a></>}
        </p>
      </div>
    </div>
  );
}
