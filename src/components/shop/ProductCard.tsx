import Link from "next/link";
import { taka } from "@/lib/format";
import { inStock, type CardProduct } from "@/lib/catalog";
import QuickAdd from "./QuickAdd";

export default function ProductCard({ p }: { p: CardProduct }) {
  const img = p.images[0]?.url;
  const off = p.compareAtPrice && p.compareAtPrice > p.price ? Math.round((1 - p.price / p.compareAtPrice) * 100) : 0;
  const available = inStock(p);
  return (
    <div className="group card flex flex-col overflow-hidden">
      <Link href={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden bg-gray-100">
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={p.images[0]?.alt || p.name} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
        )}
        {off > 0 && <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-0.5 text-xs font-bold text-white">-{off}%</span>}
        {!available && <span className="absolute right-2 top-2 rounded bg-gray-900 px-2 py-0.5 text-xs text-white">স্টক আউট</span>}
      </Link>
      <div className="flex flex-1 flex-col p-3">
        <Link href={`/product/${p.slug}`} className="line-clamp-2 text-sm font-medium hover:text-brand">{p.name}</Link>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-bold text-brand">{taka(p.price)}</span>
          {off > 0 && <span className="text-xs text-gray-400 line-through">{taka(p.compareAtPrice!)}</span>}
        </div>
        <div className="mt-auto pt-3">
          <QuickAdd p={{ id: p.id, slug: p.slug, name: p.name, price: p.price, image: img || null }} needsOptions={p._count.colors + p._count.sizes > 0} disabled={!available} />
        </div>
      </div>
    </div>
  );
}
