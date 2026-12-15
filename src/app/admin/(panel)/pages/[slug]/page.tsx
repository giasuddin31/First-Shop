import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import Flash, { PageHeader } from "@/components/admin/Flash";
import RichText from "@/components/admin/RichText";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { savePage, deletePage } from "@/app/actions/admin/content";

export default async function EditPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("content.edit");
  const { slug } = await params;
  const sp = await searchParams;
  const p = slug === "new" ? null : await db.page.findUnique({ where: { slug } });
  if (slug !== "new" && !p) notFound();
  return (
    <div className="max-w-4xl">
      <PageHeader title={p ? p.title : "নতুন পেজ"}>
        <Link href="/admin/pages" className="btn-outline text-sm">← সব পেজ</Link>
        {p && <Link href={p.slug === "about" ? "/about" : `/${p.slug}`} target="_blank" className="btn-outline text-sm">সাইটে দেখুন</Link>}
      </PageHeader>
      <Flash sp={sp} />
      <form action={savePage} className="space-y-4">
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="card grid gap-3 p-4 sm:grid-cols-2">
          <div><label className="label">শিরোনাম</label><input name="title" defaultValue={p?.title} required className="input" /></div>
          <div><label className="label">শিরোনাম (English)</label><input name="titleEn" defaultValue={p?.titleEn || ""} className="input" /></div>
          {!p && <div><label className="label">URL</label><input name="slug" placeholder="যেমন shipping-policy" className="input" /></div>}
          <div className="sm:col-span-2"><label className="label">SEO ডেসক্রিপশন</label><input name="seoDescription" defaultValue={p?.seoDescription || ""} className="input" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="showInFooter" defaultChecked={p?.showInFooter ?? true} /> ফুটারে লিংক দেখাও</label>
        </div>
        {p?.slug === "about" && <p className="text-sm text-gray-600">যোগাযোগের তথ্য ও ম্যাপ এই পেজের নিচে নিজে থেকে দেখায় — সেটিংস থেকে বদলান।</p>}
        <RichText name="content" defaultValue={p?.content} minHeight={420} />
        <div className="card p-4">
          <h2 className="font-semibold">ইংরেজি লেখা (English)</h2>
          <p className="mb-3 text-xs text-gray-500">কাস্টমার সাইট ইংরেজিতে দেখলে এটা দেখাবে। খালি রাখলে বাংলাটাই দেখাবে।</p>
          <RichText name="contentEn" defaultValue={p?.contentEn} minHeight={320} />
        </div>
        <SubmitButton>সেভ করুন</SubmitButton>
      </form>
      {p && p.slug !== "about" && <form action={deletePage} className="mt-8 border-t pt-4"><input type="hidden" name="slug" value={p.slug} /><ConfirmSubmit>পেজ ডিলিট</ConfirmSubmit></form>}
    </div>
  );
}
