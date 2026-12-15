"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "./CartProvider";
import { track } from "@/lib/track-client";

type P = { id: string; slug: string; name: string; price: number; image: string | null };

export default function QuickAdd({ p, needsOptions, disabled }: { p: P; needsOptions: boolean; disabled: boolean }) {
  const cart = useCart();
  const router = useRouter();
  if (disabled) return <button className="btn-outline w-full text-sm" disabled>স্টক আউট</button>;
  if (needsOptions)
    return <Link href={`/product/${p.slug}`} className="btn-primary w-full text-sm">অর্ডার করুন</Link>;
  const add = (go: boolean) => {
    cart.add({ productId: p.id, slug: p.slug, name: p.name, image: p.image, price: p.price, colorId: null, colorName: null, sizeId: null, sizeName: null, quantity: 1, upsellOf: null });
    track("AddToCart", { items: [{ id: p.id, name: p.name, price: p.price, quantity: 1 }], contentName: p.name });
    if (go) router.push("/checkout");
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      <button onClick={() => add(false)} className="btn-outline px-2 text-sm">কার্টে নিন</button>
      <button onClick={() => add(true)} className="btn-primary px-2 text-sm">অর্ডার</button>
    </div>
  );
}
