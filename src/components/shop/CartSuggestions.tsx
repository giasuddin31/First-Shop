"use client";
import { useEffect, useState } from "react";
import type { CardProduct } from "@/lib/catalog";
import { useCart } from "./CartProvider";
import ProductCard from "./ProductCard";
import ProductCarousel from "./ProductCarousel";
import { useT } from "./LangProvider";

/** কার্টে যা আছে তার সাথে মিলিয়ে সাজেস্টেড প্রোডাক্ট (কার্টের প্রোডাক্ট বাদ দিয়ে) */
export default function CartSuggestions({ title, productIds }: { title?: string; productIds?: string[] }) {
  const cart = useCart();
  const t = useT();
  const ids = productIds ?? cart.lines.map((l) => l.productId);
  const key = [...new Set(ids)].sort().join(",");
  const [list, setList] = useState<CardProduct[]>([]);
  useEffect(() => {
    if (!key) return;
    const ctl = new AbortController();
    fetch(`/api/suggest?ids=${encodeURIComponent(key)}&lang=${t.lang}`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((d: { products: CardProduct[] }) => setList(d.products))
      .catch(() => {});
    return () => ctl.abort();
  }, [key, t.lang]);
  const inCart = new Set(cart.lines.map((l) => l.productId));
  const shown = key ? list.filter((p) => !inCart.has(p.id)) : [];
  if (!shown.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-bold sm:text-2xl">{title ?? t("এর সাথে নিতে পারেন")}</h2>
      <ProductCarousel>
        {shown.map((p) => <ProductCard key={p.id} p={p} />)}
      </ProductCarousel>
    </section>
  );
}
