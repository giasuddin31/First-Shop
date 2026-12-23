"use client";
import Link from "next/link";
import NoImage from "./NoImage";
import { taka } from "@/lib/format";
import type { CardProduct } from "@/lib/catalog";
import QuickAdd from "./QuickAdd";
import ImageOrderButton from "./ImageOrderButton";
import { useT } from "./LangProvider";

/** প্রোডাক্ট কার্ড: পয়েন্ট ব্যাজ, ছাড়, নাম, ইউনিট/ছোট বিবরণ, দাম + MRP, গোল + বাটন */
export default function ProductCard({ p }: { p: CardProduct }) {
  const t = useT();
  const img = p.images[0]?.url;
  const mrp = p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice : 0;
  const off = mrp ? Math.round((1 - p.price / mrp) * 100) : 0;
  const available = !p.trackStock || p.allowBackorder || p.stock > 0;
  return (
    <div className="group card relative flex flex-col overflow-hidden transition hover:shadow-md">
      <div className="relative">
      <Link href={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden bg-white">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={p.images[0]?.alt || p.name} loading="lazy" className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${available ? "" : "opacity-60"}`} />
        ) : <NoImage name={p.name} />}
        {p.points > 0 && (
          <span className="absolute left-0 top-0 rounded-br-xl bg-accent px-2.5 py-1 text-xs font-bold text-white shadow-sm">{t("+{n} পয়েন্ট", { n: p.points })}</span>
        )}
        {off > 0 && <span className="absolute right-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{t("{n}% ছাড়", { n: off })}</span>}
        {!available && <span className="absolute inset-x-0 bottom-0 bg-gray-900/80 py-1 text-center text-xs font-semibold text-white">{t("স্টক আউট")}</span>}
      </Link>
      {available && <ImageOrderButton p={{ id: p.id, slug: p.slug, name: p.name, price: p.price, image: img || null }} needsOptions={p._count.colors + p._count.sizes > 0} />}
      </div>
      <div className="flex flex-1 flex-col p-3">
        <Link href={`/product/${p.slug}`} className="line-clamp-2 text-sm font-semibold leading-snug hover:text-brand" title={p.name}>{p.name}</Link>
        {p.unit && <p className="mt-0.5 text-xs font-medium text-gray-600">{p.unit}</p>}
        {p.shortDescription && <p className="mt-0.5 line-clamp-1 text-xs text-gray-500" title={p.shortDescription}>{p.shortDescription}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <div className="font-bold text-brand">{taka(p.price)}</div>
            {mrp > 0 && <div className="text-[11px] text-gray-400">MRP <span className="line-through">{taka(mrp)}</span></div>}
          </div>
          <QuickAdd p={{ id: p.id, slug: p.slug, name: p.name, price: p.price, image: img || null }} needsOptions={p._count.colors + p._count.sizes > 0} disabled={!available} />
        </div>
      </div>
    </div>
  );
}
