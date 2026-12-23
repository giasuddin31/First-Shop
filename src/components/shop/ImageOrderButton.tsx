"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Zap } from "lucide-react";
import { useCart } from "./CartProvider";
import { track } from "@/lib/track-client";
import { useT } from "./LangProvider";

type P = { id: string; slug: string; name: string; price: number; image: string | null };

const pill = "absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-accent px-4 py-1.5 text-sm font-bold text-white shadow-md ring-2 ring-white/80 transition hover:brightness-110 active:scale-95";

/** কার্ডের ছবির উপরে "অর্ডার" বাটন: কার্টে যোগ করে সরাসরি চেকআউটে নেয়; কালার/সাইজ থাকলে প্রোডাক্ট পেজে নিয়ে যায় */
export default function ImageOrderButton({ p, needsOptions }: { p: P; needsOptions: boolean }) {
  const cart = useCart();
  const router = useRouter();
  const t = useT();
  if (needsOptions)
    return <Link href={`/product/${p.slug}`} className={pill} aria-label={`${p.name} — ${t("অর্ডার")}`}><Zap size={15} /> {t("অর্ডার")}</Link>;
  const order = () => {
    cart.add({ productId: p.id, slug: p.slug, name: p.name, image: p.image, price: p.price, colorId: null, colorName: null, sizeId: null, sizeName: null, quantity: 1, upsellOf: null });
    track("AddToCart", { items: [{ id: p.id, name: p.name, price: p.price, quantity: 1 }], contentName: p.name });
    router.push("/checkout");
  };
  return (
    <button type="button" onClick={order} className={pill} aria-label={`${p.name} — ${t("অর্ডার")}`}>
      <Zap size={15} /> {t("অর্ডার")}
    </button>
  );
}
