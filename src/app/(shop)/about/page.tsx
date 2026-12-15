import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { MapPin, Phone } from "lucide-react";
import { SocialIcon, waLink } from "@/components/shop/SocialIcon";
import OwnerCard from "@/components/shop/OwnerCard";

export async function generateMetadata() {
  const p = await db.page.findUnique({ where: { slug: "about" } });
  return { title: p?.title || "আমাদের সম্পর্কে", description: p?.seoDescription || undefined };
}

export default async function About() {
  const [page, g, home] = await Promise.all([db.page.findUnique({ where: { slug: "about" } }), getSetting("general"), getSetting("home")]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="mb-6 text-3xl font-bold">{page?.title || "আমাদের সম্পর্কে"}</h1>
      {page && <div className="prose-content" dangerouslySetInnerHTML={{ __html: page.content }} />}
      {home.showOwner && <OwnerCard o={home} className="mt-10" />}

      <section id="contact" className="mt-12 scroll-mt-24">
        <h2 className="mb-5 text-2xl font-bold">যোগাযোগ</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card space-y-4 p-6">
            <div className="flex gap-3"><MapPin className="shrink-0 text-brand" /><div><div className="font-semibold">ঠিকানা</div><p className="text-gray-700">{g.address}</p></div></div>
            <div className="flex gap-3"><Phone className="shrink-0 text-brand" /><div><div className="font-semibold">ফোন</div><a href={`tel:${g.phone}`} className="text-gray-700">{g.phone}</a></div></div>
            {g.whatsapp && (
              <div className="flex gap-3"><SocialIcon name="whatsapp" size={24} /><div><div className="font-semibold">WhatsApp</div><a href={waLink(g.whatsapp)} target="_blank" rel="noopener noreferrer" className="text-gray-700">{g.whatsapp}</a></div></div>
            )}
            <div className="flex gap-2 pt-2">
              <a href={`tel:${g.phone}`} className="btn-primary">কল করুন</a>
              {g.whatsapp && <a href={waLink(g.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center rounded-lg bg-[#25D366] px-4 py-2.5 font-semibold text-white">WhatsApp</a>}
            </div>
          </div>
          {g.mapEmbedUrl && (
            <div className="overflow-hidden rounded-xl border border-gray-200">
              <iframe src={g.mapEmbedUrl} className="h-80 w-full md:h-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" title="লোকেশন ম্যাপ" />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
