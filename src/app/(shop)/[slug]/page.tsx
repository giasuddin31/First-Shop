import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT } from "@/lib/i18n";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const p = localize(await getLang(), await db.page.findUnique({ where: { slug } }));
  return p ? { title: p.title, description: p.seoDescription || undefined } : {};
}

/** Privacy Policy, Terms, Return & Refund ইত্যাদি পেজ — অ্যাডমিন থেকে এডিট হয় */
export default async function ContentPage({ params }: Props) {
  const { slug } = await params;
  const lang = await getLang();
  const t = makeT(lang);
  const p = localize(lang, await db.page.findUnique({ where: { slug } }));
  if (!p || slug === "about") notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-3xl font-bold">{p.title}</h1>
      <div className="prose-content text-gray-800" dangerouslySetInnerHTML={{ __html: p.content }} />
      {slug === "privacy-policy" && (
        <p className="mt-6"><Link href="/account/delete" className="text-brand underline">{t("অ্যাকাউন্ট ও তথ্য মুছে ফেলা")}</Link></p>
      )}
      <p className="mt-8 text-xs text-gray-500">{t("সর্বশেষ আপডেট")}: {p.updatedAt.toLocaleDateString(lang === "en" ? "en-GB" : "bn-BD", { timeZone: "Asia/Dhaka", ...(lang === "en" ? { day: "numeric", month: "long", year: "numeric" } : {}) })}</p>
    </div>
  );
}
