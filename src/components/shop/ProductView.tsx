"use client";
import Link from "next/link";
import NoImage from "./NoImage";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingCart, Zap, Check } from "lucide-react";
import { useCart } from "./CartProvider";
import { track } from "@/lib/track-client";
import { bnNum, taka } from "@/lib/format";

type Color = { id: string; name: string; hex?: string | null; swatch?: string | null; image: string | null };
type Size = { id: string; name: string; priceDiff: number };
type Upsell = {
  id: string; slug: string; name: string; price: number; image: string | null; offer: string;
  colors: Color[]; sizes: Size[]; inStock: boolean;
};
export type ProductViewData = {
  id: string; slug: string; name: string; price: number; compareAtPrice: number | null;
  shortDescription: string | null; sku: string | null; unit?: string | null; points?: number;
  category: { name: string; slug: string } | null;
  images: { url: string; alt: string | null }[];
  colors: Color[]; sizes: Size[];
  inStock: boolean; lowStock: number | null; whatsapp: string | null;
  upsells: Upsell[];
};

export default function ProductView({ product: p }: { product: ProductViewData }) {
  const cart = useCart();
  const router = useRouter();
  const [mainImg, setMainImg] = useState(p.images[0]?.url || p.colors[0]?.image || "");
  const [colorId, setColorId] = useState<string | null>(null);
  const [sizeId, setSizeId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState("");
  const [ups, setUps] = useState<Record<string, { on: boolean; colorId: string | null; sizeId: string | null }>>({});
  const [added, setAdded] = useState(false);

  const color = p.colors.find((c) => c.id === colorId) || null;
  const size = p.sizes.find((s) => s.id === sizeId) || null;
  const unit = p.price + (size?.priceDiff ?? 0);
  const off = p.compareAtPrice && p.compareAtPrice > p.price ? Math.round((1 - p.price / p.compareAtPrice) * 100) : 0;

  const thumbs = useMemo(() => {
    const all = [...p.images.map((i) => i.url), ...p.colors.map((c) => c.image).filter(Boolean) as string[]];
    return [...new Set(all)];
  }, [p]);

  function pickColor(c: Color) {
    setColorId(c.id);
    if (c.image) setMainImg(c.image);
    setErr("");
  }

  function addAll(go: boolean) {
    if (p.colors.length && !color) return setErr("অনুগ্রহ করে একটি কালার সিলেক্ট করুন");
    if (p.sizes.length && !size) return setErr("অনুগ্রহ করে একটি সাইজ সিলেক্ট করুন");
    for (const u of p.upsells) {
      const s = ups[u.id];
      if (!s?.on) continue;
      if (u.colors.length && !s.colorId) return setErr(`"${u.name}" এর কালার সিলেক্ট করুন`);
      if (u.sizes.length && !s.sizeId) return setErr(`"${u.name}" এর সাইজ সিলেক্ট করুন`);
    }
    setErr("");
    const items = [{ id: p.id, name: p.name, price: unit, quantity: qty }];
    cart.add({
      productId: p.id, slug: p.slug, name: p.name, image: color?.image || p.images[0]?.url || null, price: unit,
      colorId: color?.id ?? null, colorName: color?.name ?? null, sizeId: size?.id ?? null, sizeName: size?.name ?? null,
      quantity: qty, upsellOf: null,
    });
    for (const u of p.upsells) {
      const s = ups[u.id];
      if (!s?.on) continue;
      const uc = u.colors.find((c) => c.id === s.colorId);
      const us = u.sizes.find((x) => x.id === s.sizeId);
      const price = u.price + (us?.priceDiff ?? 0);
      cart.add({
        productId: u.id, slug: u.slug, name: u.name, image: uc?.image || u.image, price,
        colorId: uc?.id ?? null, colorName: uc?.name ?? null, sizeId: us?.id ?? null, sizeName: us?.name ?? null,
        quantity: 1, upsellOf: p.id,
      });
      items.push({ id: u.id, name: u.name, price, quantity: 1 });
    }
    track("AddToCart", { items, contentName: p.name });
    if (go) router.push("/checkout");
    else {
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    }
  }

  const waText = `আমি এই প্রোডাক্টটি অর্ডার করতে চাই: ${p.name}${color ? `, কালার: ${color.name}` : ""}${size ? `, সাইজ: ${size.name}` : ""}, পরিমাণ: ${qty}`;

  return (
    <div className="grid gap-8 md:grid-cols-2">
      {/* ছবি */}
      <div>
        <div className="aspect-square overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
          {mainImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mainImg} alt={p.name} className="h-full w-full object-contain" fetchPriority="high" />
          ) : <NoImage name={p.name} big />}
        </div>
        {thumbs.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {thumbs.map((u) => (
              <button key={u} onClick={() => setMainImg(u)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${u === mainImg ? "border-brand" : "border-transparent"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* তথ্য + বাটন */}
      <div>
        {p.category && <Link href={`/category/${p.category.slug}`} className="text-sm text-brand">{p.category.name}</Link>}
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{p.name}</h1>
        {(p.unit || (p.points ?? 0) > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            {p.unit && <span className="rounded-full bg-gray-100 px-3 py-0.5 text-gray-700">{p.unit}</span>}
            {(p.points ?? 0) > 0 && <span className="rounded-full bg-accent px-3 py-0.5 font-semibold text-white">+{bnNum(p.points!)} পয়েন্ট</span>}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-baseline gap-3">
          <span className="text-3xl font-bold text-brand">{taka(unit)}</span>
          {off > 0 && <span className="text-lg text-gray-400">MRP <span className="line-through">{taka(p.compareAtPrice!)}</span></span>}
          {off > 0 && <span className="rounded bg-red-100 px-2 py-0.5 text-sm font-semibold text-red-700">{off}% ছাড়</span>}
        </div>
        {p.shortDescription && <p className="mt-3 text-gray-700">{p.shortDescription}</p>}
        {!p.inStock && <p className="mt-3 font-semibold text-red-600">দুঃখিত, প্রোডাক্টটি এখন স্টকে নেই</p>}
        {p.lowStock && <p className="mt-3 text-sm font-semibold text-orange-600">মাত্র {p.lowStock}টি বাকি আছে!</p>}

        {p.colors.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold">কালার: <span className="font-normal">{color?.name || "সিলেক্ট করুন"}</span></div>
            <div className="flex flex-wrap gap-3">
              {p.colors.map((c) => (
                <button key={c.id} onClick={() => pickColor(c)} className={`flex w-20 flex-col items-center gap-1 rounded-lg border-2 p-1.5 text-xs ${c.id === colorId ? "border-brand bg-brand/5" : "border-gray-200"}`}>
                  {c.swatch || c.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={(c.swatch || c.image)!} alt={c.name} className="h-12 w-12 rounded object-cover" />
                  ) : (
                    <span className="h-12 w-12 rounded border border-gray-200" style={{ background: c.hex || "#eee" }} />
                  )}
                  <span className="line-clamp-1">{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {p.sizes.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold">সাইজ</div>
            <div className="flex flex-wrap gap-2">
              {p.sizes.map((s) => (
                <button key={s.id} onClick={() => { setSizeId(s.id); setErr(""); }} className={`min-w-12 rounded-lg border-2 px-3 py-2 text-sm font-medium ${s.id === sizeId ? "border-brand bg-brand text-white" : "border-gray-200"}`}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center gap-3">
          <span className="text-sm font-semibold">পরিমাণ</span>
          <div className="flex items-center rounded-lg border border-gray-300">
            <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-2.5" aria-label="কম"><Minus size={16} /></button>
            <span className="w-10 text-center font-semibold">{qty}</span>
            <button onClick={() => setQty(Math.min(50, qty + 1))} className="p-2.5" aria-label="বেশি"><Plus size={16} /></button>
          </div>
        </div>

        {p.upsells.length > 0 && p.inStock && (
          <div className="mt-5 rounded-xl border-2 border-dashed border-brand/40 bg-brand/5 p-4">
            <div className="mb-3 font-semibold">সাথে নিন, বিশেষ অফারে 🎁</div>
            <div className="space-y-3">
              {p.upsells.filter((u) => u.inStock).map((u) => {
                const s = ups[u.id] || { on: false, colorId: null, sizeId: null };
                const set = (patch: Partial<typeof s>) => setUps({ ...ups, [u.id]: { ...s, ...patch } });
                return (
                  <div key={u.id} className="rounded-lg bg-white p-3">
                    <label className="flex cursor-pointer items-center gap-3">
                      <input type="checkbox" checked={s.on} onChange={(e) => set({ on: e.target.checked })} className="h-5 w-5 accent-[var(--brand)]" />
                      {u.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={u.image} alt="" className="h-12 w-12 rounded object-cover" />
                      )}
                      <div className="flex-1">
                        <div className="text-sm font-medium">{u.name}</div>
                        <div className="text-sm"><span className="font-semibold text-brand">{taka(u.price)}</span>{u.offer && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-700">{u.offer}</span>}</div>
                      </div>
                    </label>
                    {s.on && (u.colors.length > 0 || u.sizes.length > 0) && (
                      <div className="mt-2 flex gap-2 pl-8">
                        {u.colors.length > 0 && (
                          <select className="input py-1 text-sm" value={s.colorId || ""} onChange={(e) => set({ colorId: e.target.value || null })}>
                            <option value="">কালার</option>
                            {u.colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        )}
                        {u.sizes.length > 0 && (
                          <select className="input py-1 text-sm" value={s.sizeId || ""} onChange={(e) => set({ sizeId: e.target.value || null })}>
                            <option value="">সাইজ</option>
                            {u.sizes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                          </select>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {err && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button onClick={() => addAll(false)} disabled={!p.inStock} className="btn-outline py-3.5 text-base">
            {added ? <><Check size={18} /> কার্টে যোগ হয়েছে</> : <><ShoppingCart size={18} /> Add to Cart</>}
          </button>
          <button onClick={() => addAll(true)} disabled={!p.inStock} className="btn-accent py-3.5 text-base">
            <Zap size={18} /> Order Now
          </button>
        </div>
        {p.whatsapp && (
          <a href={`https://wa.me/${p.whatsapp.replace(/\D/g, "").replace(/^0/, "880")}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer"
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] py-3 font-semibold text-white">
            WhatsApp-এ অর্ডার / প্রশ্ন করুন
          </a>
        )}
        {p.sku && <p className="mt-4 text-xs text-gray-500">SKU: {p.sku}</p>}
      </div>
    </div>
  );
}
