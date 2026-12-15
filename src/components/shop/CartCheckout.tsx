"use client";
import Link from "next/link";
import { useCart } from "./CartProvider";
import CheckoutForm, { type Location } from "./CheckoutForm";

export default function CartCheckout({ locations, texts }: { locations: Location[]; texts: { title: string; buttonText: string; note: string } }) {
  const cart = useCart();
  if (!cart.ready) return <div className="h-64 animate-pulse rounded-xl bg-gray-100" />;
  if (!cart.lines.length)
    return (
      <div className="card p-10 text-center">
        <p className="mb-4 text-gray-600">আপনার কার্ট খালি</p>
        <Link href="/shop" className="btn-primary">শপিং করুন</Link>
      </div>
    );
  return <CheckoutForm lines={cart.lines} locations={locations} texts={texts} onQty={cart.setQty} onRemove={cart.remove} onDone={cart.clear} />;
}
