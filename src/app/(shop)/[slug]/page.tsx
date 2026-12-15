import { notFound } from "next/navigation";
import { db } from "@/lib/db";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const p = await db.page.findUnique({ where: { slug } });
  return p ? { title: p.title, description: p.seoDescription || undefined } : {};
}

/** Privacy Policy, Terms, Return & Refund ইত্যাদি পেজ — অ্যাডমিন থেকে এডিট হয় */
export default async function ContentPage({ params }: Props) {
  const { slug } = await params;
  const p = await db.page.findUnique({ where: { slug } });
  if (!p || slug === "about") notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-3xl font-bold">{p.title}</h1>
      <div className="prose-content text-gray-800" dangerouslySetInnerHTML={{ __html: p.content }} />
      <p className="mt-8 text-xs text-gray-500">সর্বশেষ আপডেট: {p.updatedAt.toLocaleDateString("bn-BD", { timeZone: "Asia/Dhaka" })}</p>
    </div>
  );
}
