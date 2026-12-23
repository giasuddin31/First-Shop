"use client";
import Link from "next/link";
import { useCart } from "./CartProvider";
import CheckoutForm, { type CheckoutTexts, type Location } from "./CheckoutForm";
import { useT } from "./LangProvider";

export default function CartCheckout({ locations, texts }: { locations: Location[]; texts: CheckoutTexts }) {
  const cart = useCart();
  const t = useT();
  if (!cart.ready) return <div className="h-64 animate-pulse rounded-xl bg-gray-100" />;
  if (!cart.lines.length)
    return (
      <div className="card p-10 text-center">
        <p className="mb-4 text-gray-600">{t("আপনার কার্ট খালি")}</p>
        <Link href="/shop" className="btn-primary">{t("শপিং করুন")}</Link>
      </div>
    );
  return <CheckoutForm lines={cart.lines} locations={locations} texts={texts} onQty={cart.setQty} onRemove={cart.remove}
      onAddBump={(b) => cart.add({ productId: b.productId, slug: b.slug, name: b.name, image: b.image, price: b.price, colorId: null, colorName: null, sizeId: null, sizeName: null, quantity: 1, upsellOf: b.upsellOf })} onDone={cart.clear} />;
}
