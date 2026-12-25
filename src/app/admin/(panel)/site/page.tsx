import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can, type Permission } from "@/lib/permissions";
import { PageHeader } from "@/components/admin/Flash";
import PageCard from "@/components/admin/PageCard";

export const metadata = { title: "ওয়েবসাইটের পেজ এডিট" };

type Card = { emoji: string; title: string; edit: string; view?: string; note?: string; perm: Permission };

// থ্যাংক-ইউ পেজ অর্ডার ছাড়া খোলে না, তাই ওটার "সাইটে দেখুন" নেই
const SITE_CARDS: Card[] = [
  { emoji: "🏠", title: "হোম পেজ", edit: "/admin/content", view: "/", note: "ব্যানার, সেকশন ও রিভিউ", perm: "content.edit" },
  { emoji: "🛍️", title: "সব প্রোডাক্ট", edit: "/admin/products", view: "/shop", note: "প্রোডাক্ট পেজের ছবি, দাম ও লেখা", perm: "products.edit" },
  { emoji: "🗂️", title: "ক্যাটাগরি পেজ", edit: "/admin/categories", note: "নাম, আইকন ও প্রোডাক্টের ক্রম", perm: "categories.edit" },
  { emoji: "💳", title: "চেকআউট", edit: "/admin/settings#checkout", view: "/checkout", note: "শিরোনাম, বাটন ও পেমেন্টের লেখা", perm: "settings.edit" },
  { emoji: "🎉", title: "থ্যাংক-ইউ পেজ", edit: "/admin/settings#checkout-thankYouText", note: "অর্ডারের পরে যে লেখা দেখায়", perm: "settings.edit" },
  { emoji: "📞", title: "লোগো, ফোন ও ঠিকানা", edit: "/admin/settings#general", view: "/about", note: "হেডার ও যোগাযোগের তথ্য", perm: "settings.edit" },
  { emoji: "🔗", title: "ফুটার ও সোশ্যাল লিংক", edit: "/admin/pages#footer", note: "সব পেজের নিচের অংশ", perm: "content.edit" },
  { emoji: "🎨", title: "কালার থিম", edit: "/admin/theme", note: "হেডার, মেনু ও ফুটারের রং", perm: "settings.edit" },
];

const PAGE_EMOJI: Record<string, string> = {
  about: "ℹ️", "privacy-policy": "🔒", "terms-and-conditions": "📜", "customer-data-protection": "🛡️", "return-refund-policy": "↩️",
};

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

export default async function SitePages() {
  const { permissions } = await requireAdmin();
  const showPages = can(permissions, "content.edit");
  const showLandings = can(permissions, "landing.edit");
  const [pages, landings] = await Promise.all([
    showPages ? db.page.findMany({ orderBy: { title: "asc" }, select: { slug: true, title: true } }) : [],
    showLandings ? db.landingPage.findMany({ orderBy: { updatedAt: "desc" }, select: { id: true, slug: true, title: true, published: true } }) : [],
  ]);
  const cards = SITE_CARDS.filter((c) => can(permissions, c.perm));
  return (
    <div className="max-w-6xl">
      <PageHeader title="ওয়েবসাইটের পেজ এডিট করুন" />
      {cards.length || showLandings ? (
        <p className="-mt-3 mb-6 text-sm text-gray-600">যে পেজ বদলাতে চান তার কার্ডে চাপুন — এডিটর খুলবে, বদলে &quot;সেভ করুন&quot; চাপুন। কোণের তীরে চাপলে পেজটা সাইটে দেখা যাবে।</p>
      ) : (
        <p className="text-gray-600">কোনো পেজ এডিট করার অনুমতি আপনার নেই।</p>
      )}
      {cards.length > 0 && (
        <Section title="মূল পেজ">
          {cards.map(({ perm, ...c }) => <PageCard key={perm + c.edit} {...c} />)}
        </Section>
      )}
      {showLandings && (
        <Section title="ল্যান্ডিং পেজ" action={<Link href="/admin/landing" className="btn-outline px-3 py-2 text-sm">+ নতুন ল্যান্ডিং পেজ</Link>}>
          {landings.map((l) => <PageCard key={l.id} emoji="🚀" title={l.title} edit={`/admin/landing/${l.id}`} view={`/lp/${l.slug}`} note={l.published ? undefined : "ড্রাফট — এখনো পাবলিশ হয়নি"} />)}
          {!landings.length && <p className="text-sm text-gray-500">এখনো কোনো ল্যান্ডিং পেজ নেই।</p>}
        </Section>
      )}
      {showPages && (
        <Section title="তথ্য ও পলিসি পেজ" action={<Link href="/admin/pages/new" className="btn-outline px-3 py-2 text-sm">+ নতুন পেজ</Link>}>
          {pages.map((p) => <PageCard key={p.slug} emoji={PAGE_EMOJI[p.slug] || "📄"} title={p.title} edit={`/admin/pages/${p.slug}`} view={p.slug === "about" ? "/about" : `/${p.slug}`} />)}
        </Section>
      )}
    </div>
  );
}
