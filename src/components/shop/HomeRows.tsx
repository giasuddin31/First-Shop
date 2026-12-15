import Link from "next/link";
import { CategoryIcon } from "@/lib/category-icons";

type Card = { id: string; image: string; mobileImage: string | null; title: string | null; link: string | null };

/** পাশাপাশি স্ক্রল করা ব্যানার কার্ড (অ্যাডমিন > হোমপেজ কনটেন্ট > ব্যানার, "ছোট কার্ড") */
export function BannerCards({ cards }: { cards: Card[] }) {
  if (!cards.length) return null;
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] lg:mx-0 lg:px-0">
      {cards.map((c) => {
        const inner = (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.mobileImage || c.image} alt={c.title || ""} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            {c.title && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pb-2.5 pt-8 text-sm font-medium text-white">
                <span className="line-clamp-2">{c.title}</span>
              </div>
            )}
          </>
        );
        const cls = "group relative aspect-[3/4] w-36 shrink-0 snap-start overflow-hidden rounded-2xl bg-gray-200 shadow-sm sm:w-40";
        return c.link ? (
          <Link key={c.id} href={c.link} className={cls}>{inner}</Link>
        ) : (
          <div key={c.id} className={cls}>{inner}</div>
        );
      })}
    </div>
  );
}

type Cat = { id: string; name: string; slug: string; icon: string | null; image: string | null };

/** গোল কোনার ক্যাটাগরি টাইলের সারি — আইকন বা ছবি, নিচে নাম */
export function CategoryTiles({ cats, title = "ক্যাটাগরি" }: { cats: Cat[]; title?: string }) {
  if (!cats.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] lg:mx-0 lg:px-0">
        {cats.map((c) => (
          <Link key={c.id} href={`/category/${c.slug}`} className="group flex w-[84px] shrink-0 flex-col items-center gap-1.5 text-center">
            <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-black/[.06] transition group-hover:bg-brand/15 group-hover:ring-2 group-hover:ring-brand/30">
              <CategoryIcon icon={c.icon} image={c.image} size={24} imageClass="h-full w-full object-cover" />
            </span>
            <span className="w-full truncate text-xs text-gray-700 group-hover:text-brand" title={c.name}>{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
