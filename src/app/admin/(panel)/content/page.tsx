import { db } from "@/lib/db";
import { bnNum } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getDraftBanners, getDraftReviews, getDraftSettings } from "@/lib/draft";
import Flash, { PageHeader } from "@/components/admin/Flash";
import SortableList from "@/components/admin/SortableList";
import { SingleMedia } from "@/components/admin/MediaInput";
import TrustItems from "@/components/admin/TrustItems";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { saveSettingsForm } from "@/app/actions/admin/settings";
import { saveBanner, addStarterBannersAction, deleteBanner, reorderBanners, saveReview, deleteReview, reorderReviews } from "@/app/actions/admin/content";

export const metadata = { title: "হোমপেজ কনটেন্ট" };

type B = { id?: string; image?: string; mobileImage?: string | null; title?: string | null; subtitle?: string | null; link?: string | null; buttonText?: string | null; titleEn?: string | null; imageEn?: string | null; mobileImageEn?: string | null; subtitleEn?: string | null; buttonTextEn?: string | null; active?: boolean; placement?: string; overlay?: boolean };
function BannerForm({ b }: { b?: B }) {
  return (
    <form action={saveBanner} className="grid gap-3 sm:grid-cols-2">
      {b?.id && <input type="hidden" name="id" value={b.id} />}
      <div className="sm:col-span-2"><label className="label">কোথায় দেখাবে</label>
        <select name="placement" defaultValue={b?.placement || "hero"} className="input">
          <option value="hero">বড় স্লাইডার (উপরে, পুরো চওড়া — কম্পিউটারে ১৯২০×৮০০, মোবাইলে ১০৮০×৫৪০ ছবি)</option>
          <option value="card">ছোট কার্ড (পাশাপাশি স্ক্রল — ৩:৪ খাড়া ছবি, নিচে শিরোনাম)</option>
        </select></div>
      <SingleMedia name="image" label="ছবি" defaultValue={b?.image} />
      <SingleMedia name="mobileImage" label="মোবাইলের ছবি (ঐচ্ছিক)" defaultValue={b?.mobileImage} />
      <input name="title" defaultValue={b?.title || ""} placeholder="শিরোনাম (ঐচ্ছিক)" className="input" />
      <input name="subtitle" defaultValue={b?.subtitle || ""} placeholder="ছোট লেখা (ঐচ্ছিক)" className="input" />
      <input name="buttonText" defaultValue={b?.buttonText || ""} placeholder="বাটনের লেখা (ঐচ্ছিক)" className="input" />
      <details className="rounded-lg border border-gray-200 p-3 sm:col-span-2" open={!!(b?.titleEn || b?.subtitleEn || b?.buttonTextEn || b?.imageEn)}>
        <summary className="cursor-pointer text-sm font-medium">ইংরেজি (English) — সাইট ইংরেজিতে দেখলে</summary>
        <div className="mt-2 grid gap-2">
          <input name="titleEn" defaultValue={b?.titleEn || ""} placeholder="Title (English)" className="input" />
          <input name="subtitleEn" defaultValue={b?.subtitleEn || ""} placeholder="Subtitle (English)" className="input" />
          <input name="buttonTextEn" defaultValue={b?.buttonTextEn || ""} placeholder="Button text (English)" className="input" />
          <p className="text-xs text-gray-500">ছবিতেই বাংলা লেখা থাকলে ইংরেজি লেখার আলাদা ছবি দিতে পারেন (খালি রাখলে একই ছবি)।</p>
          <SingleMedia name="imageEn" label="ছবি (English)" defaultValue={b?.imageEn} />
          <SingleMedia name="mobileImageEn" label="মোবাইলের ছবি (English)" defaultValue={b?.mobileImageEn} />
        </div>
      </details>
      <input name="link" defaultValue={b?.link || ""} placeholder="লিংক, যেমন /product/... বা /lp/..." className="input" />
      <label className="flex items-center gap-2 text-sm" title="ছবিতেই লেখা ডিজাইন করা থাকলে টিক তুলে দিন — তখন শিরোনাম শুধু গুগল/স্ক্রিন রিডারের জন্য থাকে"><input type="checkbox" name="overlay" defaultChecked={b?.overlay ?? true} /> শিরোনাম/বাটন ছবির উপর দেখাও</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={b?.active ?? true} /> চালু</label>
      <div><SubmitButton className="btn-primary text-sm">{b?.id ? "আপডেট" : "ব্যানার যোগ করুন"}</SubmitButton></div>
    </form>
  );
}

/** যোগ/এডিট/ডিলিট হলে তালিকা নতুন করে আঁকে (শুধু ক্রম বদলালে নয়) */
const listKey = (rows: { id: string }[]) => JSON.stringify([...rows].sort((a, b) => a.id.localeCompare(b.id)));

export default async function Content({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("content.edit");
  const sp = await searchParams;
  const [{ home }, banners, reviews, products] = await Promise.all([
    getDraftSettings("home"),
    getDraftBanners(),
    getDraftReviews(),
    db.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    // খসড়া বাতিল করলে ফর্মের ঘরগুলো যেন লাইভ মানে ফেরে, তাই key
    <div key={sp.discarded} className="max-w-5xl space-y-6">
      <PageHeader title="হোমপেজ কনটেন্ট" />
      <Flash sp={sp} />
      <p className="text-sm text-gray-600">এই পেজে যা বদলাবেন সব আগে খসড়ায় জমা হয়। &quot;হোমপেজে আপডেট করুন&quot; না চাপা পর্যন্ত সাইট আগের মতোই থাকে।</p>
      {sp.banners != null && <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{Number(sp.banners) ? `✓ ${bnNum(sp.banners)}টি স্লাইডার ব্যানার খসড়ায় যোগ হয়েছে।` : "শুরুর সব ব্যানার আগেই আছে।"}</div>}

      <section className="card p-5">
        <h2 className="mb-1 text-lg font-semibold">ব্যানার (স্লাইডার ও কার্ড)</h2>
        <p className="mb-3 text-sm text-gray-600">বড় স্লাইডার হোমপেজের সবার উপরে ৫ সেকেন্ড পরপর নিজে থেকে বদলায় (তীর, ডট ও মোবাইলে সোয়াইপ করেও বদলানো যায়)। যত খুশি ব্যানার রাখা যায়, টেনে ক্রম ঠিক করুন। ছোট কার্ডগুলো পাশাপাশি স্ক্রল করে দেখায়।</p>
        <form action={addStarterBannersAction} className="mb-3"><SubmitButton className="btn-outline text-sm">+ নিত্য সংসারের শুরুর স্লাইডার ব্যানার (১৪টা) যোগ করুন — যেগুলো নেই</SubmitButton></form>
        <SortableList
          key={listKey(banners)}
          items={banners.map((b) => ({
            id: b.id, image: b.image,
            label: (
              <details>
                <summary className="cursor-pointer text-sm"><span className="mr-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs">{b.placement === "card" ? "কার্ড" : "স্লাইডার"}</span>{b.title || "(শিরোনাম নেই)"} {!b.active && <span className="text-gray-400">· বন্ধ</span>}</summary>
                <div className="mt-3"><BannerForm b={b} /></div>
                <form action={deleteBanner} className="mt-2"><input type="hidden" name="id" value={b.id} /><ConfirmSubmit className="text-xs text-red-600">ডিলিট</ConfirmSubmit></form>
              </details>
            ),
          }))}
          onSave={reorderBanners}
        />
        <div className="mt-4 rounded-lg border border-dashed p-4"><BannerForm /></div>
      </section>

      <form action={saveSettingsForm} className="card space-y-3 p-5">
        <input type="hidden" name="_key" value="home" />
        <input type="hidden" name="_back" value="/admin/content" />
        <h2 className="text-lg font-semibold">হোমপেজের সেকশন</h2>
        {[["categorySidebar", "বাম পাশে ক্যাটাগরি সাইডবার"], ["showCategories", "ক্যাটাগরি সেকশন"], ["showFeatured", "প্রোডাক্ট গ্রিড"], ["showTrust", "কেন আমরা / ট্রাস্ট সেকশন"], ["showReviews", "রিভিউ সেকশন"]].map(([k, l]) => (
          <label key={k} className="flex items-center gap-2 text-sm"><input type="hidden" name={`_has_${k}`} value="1" /><input type="checkbox" name={k} defaultChecked={home[k as keyof typeof home] as boolean} /> {l} দেখাও</label>
        ))}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">প্রোডাক্ট গ্রিডের শিরোনাম</label><input name="featuredTitle" defaultValue={home.featuredTitle} className="input" /></div>
          <div><label className="label">English</label><input name="featuredTitleEn" defaultValue={home.featuredTitleEn} className="input" /></div>
          <div><label className="label">ট্রাস্ট সেকশনের শিরোনাম</label><input name="trustTitle" defaultValue={home.trustTitle} className="input" /></div>
          <div><label className="label">English</label><input name="trustTitleEn" defaultValue={home.trustTitleEn} className="input" /></div>
        </div>
        <div><label className="label">ট্রাস্ট পয়েন্টগুলো</label><TrustItems name="trustItems" defaultValue={home.trustItems} /></div>
        <details className="rounded-lg border border-gray-200 p-3">
          <summary className="cursor-pointer text-sm font-medium">ট্রাস্ট পয়েন্টগুলো (English) — সাইট ইংরেজিতে দেখলে</summary>
          <div className="mt-2"><TrustItems name="trustItemsEn" defaultValue={home.trustItemsEn} /></div>
        </details>
        <fieldset className="space-y-3 rounded-lg border border-gray-200 p-4">
          <legend className="px-1 font-semibold">মালিক / CEO-র ছবি ও নাম</legend>
          <label className="flex items-center gap-2 text-sm"><input type="hidden" name="_has_showOwner" value="1" /><input type="checkbox" name="showOwner" defaultChecked={home.showOwner} /> হোমপেজ ও &quot;আমাদের সম্পর্কে&quot; পেজে দেখাও</label>
          <div><label className="label">হোমপেজে কোথায়</label>
            <select name="ownerPosition" defaultValue={home.ownerPosition} className="input">
              <option value="bottom">নিচে — ফুটারের ঠিক উপরে</option>
              <option value="top">উপরে — ব্যানারের নিচে</option>
            </select>
          </div>
          <SingleMedia name="ownerPhoto" label="ছবি (লম্বা ছবি ভালো দেখায়)" defaultValue={home.ownerPhoto} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">নাম</label><input name="ownerName" defaultValue={home.ownerName} maxLength={80} className="input" /></div>
            <div><label className="label">পদবি</label><input name="ownerTitle" defaultValue={home.ownerTitle} maxLength={80} className="input" /></div>
            <div className="sm:col-start-2"><label className="label">পদবি (English)</label><input name="ownerTitleEn" defaultValue={home.ownerTitleEn} maxLength={80} className="input" /></div>
          </div>
          <div><label className="label">ছোট বার্তা (খালি রাখলে দেখাবে না)</label><textarea name="ownerMessage" defaultValue={home.ownerMessage} rows={3} maxLength={400} className="input" /></div>
          <div><label className="label">ছোট বার্তা (English)</label><textarea name="ownerMessageEn" defaultValue={home.ownerMessageEn} rows={3} maxLength={400} className="input" /></div>
        </fieldset>
        <SubmitButton>সেভ করুন</SubmitButton>
      </form>

      <section id="reviews" className="card p-5">
        <h2 className="mb-3 text-lg font-semibold">কাস্টমার রিভিউ</h2>
        <SortableList
          key={listKey(reviews)}
          items={reviews.map((r) => ({
            id: r.id, image: r.image,
            label: (
              <details>
                <summary className="cursor-pointer text-sm"><b>{r.name}</b> — {"★".repeat(r.rating)} <span className="text-gray-500">{r.text.slice(0, 60)}</span> {!r.active && "· বন্ধ"}</summary>
                <ReviewForm r={r} products={products} />
                <form action={deleteReview} className="mt-2"><input type="hidden" name="id" value={r.id} /><ConfirmSubmit className="text-xs text-red-600">ডিলিট</ConfirmSubmit></form>
              </details>
            ),
          }))}
          onSave={reorderReviews}
        />
        <div className="mt-4 rounded-lg border border-dashed p-4"><ReviewForm products={products} /></div>
      </section>
    </div>
  );
}

function ReviewForm({ r, products }: { r?: { id: string; name: string; text: string; rating: number; image: string | null; productId: string | null; active: boolean; showHome: boolean }; products: { id: string; name: string }[] }) {
  return (
    <form action={saveReview} className="mt-3 grid gap-3 sm:grid-cols-2">
      {r && <input type="hidden" name="id" value={r.id} />}
      <input name="name" defaultValue={r?.name} placeholder="কাস্টমারের নাম" required className="input" />
      <select name="rating" defaultValue={r?.rating ?? 5} className="input">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}</select>
      <textarea name="text" defaultValue={r?.text} placeholder="রিভিউ" required rows={2} className="input sm:col-span-2" />
      <select name="productId" defaultValue={r?.productId || ""} className="input"><option value="">কোনো প্রোডাক্টের সাথে নয়</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <SingleMedia name="image" label="স্ক্রিনশট/ছবি (ঐচ্ছিক)" defaultValue={r?.image} />
      <div className="flex gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={r?.active ?? true} /> চালু</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="showHome" defaultChecked={r?.showHome ?? true} /> হোমপেজে দেখাও</label>
      </div>
      <div><SubmitButton className="btn-primary text-sm">{r ? "আপডেট" : "রিভিউ যোগ করুন"}</SubmitButton></div>
    </form>
  );
}
