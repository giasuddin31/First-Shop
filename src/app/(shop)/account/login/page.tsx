import { redirect } from "next/navigation";
import { currentCustomer } from "@/lib/customer-auth";
import { getSetting } from "@/lib/settings";
import { LoginForm, SetPasswordForm } from "@/components/shop/AccountForms";
import { Gift } from "lucide-react";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: makeT(await getLang())("আমার অ্যাকাউন্ট — লগইন"), robots: { index: false } };
}

export default async function AccountLogin({ searchParams }: { searchParams: Promise<{ t?: string; new?: string }> }) {
  if (await currentCustomer()) redirect("/account");
  const lang = await getLang();
  const tr = makeT(lang);
  const [{ t, new: isNew }, rewards] = localize(lang, await Promise.all([searchParams, getSetting("rewards")]));
  const token = t && t.length < 80 ? t : undefined;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-bold">{tr("আমার অ্যাকাউন্ট")}</h1>
      {rewards.enabled && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-accent/10 p-4 text-sm text-gray-800">
          <Gift size={20} className="mt-0.5 shrink-0 text-accent" /> {rewards.note}
        </p>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {token ? (
          <section className="card p-5 md:col-span-2 md:max-w-md">
            <h2 className="mb-1 text-lg font-semibold">{tr("অ্যাকাউন্ট চালু করুন")}</h2>
            <p className="mb-4 text-sm text-gray-600">{tr("শুধু একটা পাসওয়ার্ড দিন। পরে মোবাইল নম্বর আর এই পাসওয়ার্ড দিয়ে লগইন করে অর্ডার আর পয়েন্ট দেখবেন।")}</p>
            <SetPasswordForm token={token} />
          </section>
        ) : (
          <>
            <section className={`card p-5 ${isNew ? "order-2" : ""}`}>
              <h2 className="mb-4 text-lg font-semibold">{tr("লগইন")}</h2>
              <LoginForm />
            </section>
            <section className="card p-5">
              <h2 className="mb-1 text-lg font-semibold">{tr("প্রথমবার / পাসওয়ার্ড ভুলে গেছেন")}</h2>
              <p className="mb-4 text-sm text-gray-600">{tr("আমাদের থেকে অন্তত একবার অর্ডার করে থাকলে আপনার অ্যাকাউন্ট তৈরি হয়ে আছে। নিচে তথ্য দিয়ে পাসওয়ার্ড সেট করুন।")}</p>
              <SetPasswordForm />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
