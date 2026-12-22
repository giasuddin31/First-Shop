"use client";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart } from "@/components/shop/CartProvider";
import { taka } from "@/lib/format";
import CartSuggestions from "@/components/shop/CartSuggestions";
import { useT } from "@/components/shop/LangProvider";
import { getQuote } from "@/app/actions/checkout";
import type { Quote } from "@/lib/pricing";
import { useEffect, useState } from "react";

export default function CartPage() {
  const cart = useCart();
  const t = useT();
  // সার্ভারের হিসাব: প্যাক/অফারের ছাড়, এখনকার দাম, আর এখনকার ভাষায় নাম/কালার
  const [quote, setQuote] = useState<Quote | null>(null);
  const key = JSON.stringify(cart.lines.map((l) => [l.productId, l.colorId, l.sizeId, l.upsellOf, l.quantity]));
  useEffect(() => {
    if (!cart.ready || !cart.lines.length) return;
    let alive = true;
    const timer = setTimeout(() => getQuote(cart.lines.map((l) => ({ productId: l.productId, colorId: l.colorId, sizeId: l.sizeId, quantity: l.quantity, upsellOf: l.upsellOf })), null, null, t.lang)
      .then((q) => alive && setQuote(q)).catch(() => {}), 200);
    return () => { alive = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, t.lang, cart.ready]);
  const shown = (i: number, productId: string) => (quote?.lines[i]?.productId === productId ? quote.lines[i] : null);
  const saving = quote && quote.lines.length === cart.lines.length ? quote.lines.reduce((s, l) => s + l.discount, 0) : 0;
  const subtotal = quote && quote.lines.length === cart.lines.length ? quote.subtotal : cart.subtotal;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold">{t("আপনার কার্ট")}</h1>
      {!cart.ready ? null : cart.lines.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="mb-4 text-gray-600">{t("কার্ট খালি")}</p>
          <Link href="/shop" className="btn-primary">{t("শপিং করুন")}</Link>
        </div>
      ) : (
        <div className="card divide-y divide-gray-100">
          {cart.lines.map((l, i) => (
            <div key={l.key} className="flex items-center gap-3 p-4">
              {l.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.image} alt="" className="h-16 w-16 rounded object-cover" />
              )}
              <div className="flex-1">
                <Link href={`/product/${l.slug}`} className="font-medium">{shown(i, l.productId)?.name ?? l.name}</Link>
                <div className="text-xs text-gray-500">{(shown(i, l.productId) ? [shown(i, l.productId)!.color, shown(i, l.productId)!.size] : [l.colorName, l.sizeName]).filter(Boolean).join(" / ")}{l.upsellOf ? ` · ${t("অফার আইটেম")}` : ""}</div>
                <div className="text-sm font-semibold text-brand">{taka(shown(i, l.productId)?.unitPrice ?? l.price)}</div>
                {!!shown(i, l.productId)?.discount && <div className="text-xs font-semibold text-green-700">{shown(i, l.productId)!.offerNote} −{taka(shown(i, l.productId)!.discount)}</div>}
              </div>
              <div className="flex items-center rounded border border-gray-300">
                <button onClick={() => cart.setQty(l.key, l.quantity - 1)} className="p-1.5"><Minus size={14} /></button>
                <span className="w-8 text-center">{l.quantity}</span>
                <button onClick={() => cart.setQty(l.key, l.quantity + 1)} className="p-1.5"><Plus size={14} /></button>
              </div>
              <button onClick={() => cart.remove(l.key)} className="p-2 text-gray-400 hover:text-red-600" aria-label={t("সরান")}><Trash2 size={18} /></button>
            </div>
          ))}
          <div className="flex items-center justify-between p-4">
            <span className="font-semibold">{t("সাবটোটাল")}: {taka(subtotal)}{saving > 0 && <span className="block text-xs font-normal text-green-700">{t("সাশ্রয়")} {taka(saving)}</span>}</span>
            <Link href="/checkout" className="btn-primary">{t("চেকআউট করুন")}</Link>
          </div>
        </div>
      )}
      </div>
      {cart.ready && cart.lines.length > 0 && <CartSuggestions />}
    </div>
  );
}
