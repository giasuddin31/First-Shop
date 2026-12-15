"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { useCart } from "./CartProvider";
import { track } from "@/lib/track-client";
import { useT } from "./LangProvider";

type P = { id: string; slug: string; name: string; price: number; image: string | null };

const round = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition";

/** কার্ডের গোল + বাটন: কার্টে যোগ করে; কালার/সাইজ থাকলে প্রোডাক্ট পেজে নিয়ে যায় */
export default function QuickAdd({ p, needsOptions, disabled }: { p: P; needsOptions: boolean; disabled: boolean }) {
  const cart = useCart();
  const [done, setDone] = useState(false);
  const t = useT();
  if (disabled) return <span className={`${round} bg-gray-300`} aria-label={t("স্টক আউট")}><Plus size={20} /></span>;
  if (needsOptions)
    return <Link href={`/product/${p.slug}`} className={`${round} bg-brand hover:bg-brand-dark`} aria-label={`${p.name} — ${t("অপশন বেছে নিন")}`}><Plus size={20} /></Link>;
  const add = () => {
    cart.add({ productId: p.id, slug: p.slug, name: p.name, image: p.image, price: p.price, colorId: null, colorName: null, sizeId: null, sizeName: null, quantity: 1, upsellOf: null });
    track("AddToCart", { items: [{ id: p.id, name: p.name, price: p.price, quantity: 1 }], contentName: p.name });
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <button onClick={add} className={`${round} ${done ? "bg-accent" : "bg-brand hover:bg-brand-dark"}`} aria-label={`${p.name} — ${t("কার্টে যোগ করুন")}`}>
      {done ? <Check size={20} /> : <Plus size={20} />}
    </button>
  );
}
