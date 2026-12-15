"use client";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart } from "@/components/shop/CartProvider";
import { taka } from "@/lib/format";
import CartSuggestions from "@/components/shop/CartSuggestions";

export default function CartPage() {
  const cart = useCart();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold">আপনার কার্ট</h1>
      {!cart.ready ? null : cart.lines.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="mb-4 text-gray-600">কার্ট খালি</p>
          <Link href="/shop" className="btn-primary">শপিং করুন</Link>
        </div>
      ) : (
        <div className="card divide-y divide-gray-100">
          {cart.lines.map((l) => (
            <div key={l.key} className="flex items-center gap-3 p-4">
              {l.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.image} alt="" className="h-16 w-16 rounded object-cover" />
              )}
              <div className="flex-1">
                <Link href={`/product/${l.slug}`} className="font-medium">{l.name}</Link>
                <div className="text-xs text-gray-500">{[l.colorName, l.sizeName].filter(Boolean).join(" / ")}{l.upsellOf ? " · অফার আইটেম" : ""}</div>
                <div className="text-sm font-semibold text-brand">{taka(l.price)}</div>
              </div>
              <div className="flex items-center rounded border border-gray-300">
                <button onClick={() => cart.setQty(l.key, l.quantity - 1)} className="p-1.5"><Minus size={14} /></button>
                <span className="w-8 text-center">{l.quantity}</span>
                <button onClick={() => cart.setQty(l.key, l.quantity + 1)} className="p-1.5"><Plus size={14} /></button>
              </div>
              <button onClick={() => cart.remove(l.key)} className="p-2 text-gray-400 hover:text-red-600" aria-label="সরান"><Trash2 size={18} /></button>
            </div>
          ))}
          <div className="flex items-center justify-between p-4">
            <span className="font-semibold">সাবটোটাল: {taka(cart.subtotal)}</span>
            <Link href="/checkout" className="btn-primary">চেকআউট করুন</Link>
          </div>
        </div>
      )}
      </div>
      {cart.ready && cart.lines.length > 0 && <CartSuggestions />}
    </div>
  );
}
