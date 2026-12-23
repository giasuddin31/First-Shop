"use client";
import Link from "next/link";
import NoImage from "./NoImage";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingCart, Zap, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useCart } from "./CartProvider";
import { track } from "@/lib/track-client";
import { taka } from "@/lib/format";
import { useT } from "./LangProvider";
import PackPicker from "./PackPicker";
import { variantsLeft } from "@/lib/variants";
import { packSaving, type Pack } from "@/lib/packs";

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
  /** কালার/সাইজ অনুযায়ী স্টক: "colorId|sizeId" → কতটা আছে (চালু না থাকলে null) */
  variantStock?: Record<string, number> | null;
  upsells: Upsell[];
  packs?: Pack[];
};

export default function ProductView({ product: p, children }: { product: ProductViewData; children?: React.ReactNode }) {
  const cart = useCart();
  const router = useRouter();
  const t = useT();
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
  // কালার/সাইজ অনুযায়ী স্টক — কোনো কালার/সাইজ বাছাই না হলে বাকি সব মিলিয়ে দেখে
  const vs = p.variantStock;
  const left = (cId: string | null, sId: string | null) => variantsLeft(p, cId, sId);
  const comboLeft = vs && (!p.colors.length || color) && (!p.sizes.length || size) ? left(color?.id ?? null, size?.id ?? null) : null;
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
    if (p.colors.length && !color) return setErr(t("অনুগ্রহ করে একটি কালার সিলেক্ট করুন"));
    if (p.sizes.length && !size) return setErr(t("অনুগ্রহ করে একটি সাইজ সিলেক্ট করুন"));
    if (comboLeft != null && comboLeft < qty)
      return setErr(comboLeft <= 0 ? t("এই কালার/সাইজটি এখন স্টকে নেই, অন্যটা বাছাই করুন") : t("এই কালার/সাইজের মাত্র {n}টি আছে", { n: comboLeft }));
    for (const u of p.upsells) {
      const s = ups[u.id];
      if (!s?.on) continue;
      if (u.colors.length && !s.colorId) return setErr(t("\"{name}\" এর কালার সিলেক্ট করুন", { name: u.name }));
      if (u.sizes.length && !s.sizeId) return setErr(t("\"{name}\" এর সাইজ সিলেক্ট করুন", { name: u.name }));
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

  // ছবির উপরের "অর্ডার" বাটন: Order Now এর মতোই; কালার/সাইজ বাকি থাকলে নিচের এরর মেসেজে স্ক্রল করে
  const errRef = useRef<HTMLParagraphElement>(null);
  function orderFromImage() {
    addAll(true);
    setTimeout(() => errRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  const imgIdx = Math.max(0, thumbs.indexOf(mainImg));
  const step = (d: number) => thumbs.length > 1 && setMainImg(thumbs[(imgIdx + d + thumbs.length) % thumbs.length]);
  const touchX = useRef<number | null>(null);
  const shownUps = p.inStock ? p.upsells.filter((u) => u.inStock) : [];
  const chosenUps = shownUps.filter((u) => ups[u.id]?.on);
  const packSave = packSaving(p.price, p.packs ?? [], qty);
  const bundleTotal = unit * qty - packSave + chosenUps.reduce((t, u) => t + u.price + (u.sizes.find((x) => x.id === ups[u.id]?.sizeId)?.priceDiff ?? 0), 0);

  const waText = `${t("আমি এই প্রোডাক্টটি অর্ডার করতে চাই")}: ${p.name}${color ? `, ${t("কালার")}: ${color.name}` : ""}${size ? `, ${t("সাইজ")}: ${size.name}` : ""}, ${t("পরিমাণ")}: ${qty}`;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
      {/* ছবি: বাম পাশে লম্বা থাম্বনেইল, ডানে বড় ছবি + তীর */}
      <div className="md:sticky md:top-20 md:self-start">
        <div className={`flex flex-col-reverse gap-3 ${thumbs.length > 1 ? "md:grid md:grid-cols-[76px_minmax(0,1fr)]" : ""}`}>
          {thumbs.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 md:max-h-[560px] md:flex-col md:overflow-y-auto md:overflow-x-visible md:pb-0 md:pr-1">
              {thumbs.map((u, i) => (
                <button key={u} onClick={() => setMainImg(u)} aria-label={t("ছবি {n}", { n: i + 1 })}
                  className={`aspect-square w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white md:w-full ${u === mainImg ? "border-brand" : "border-gray-200 opacity-80 hover:opacity-100"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="" className="h-full w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-gray-200 bg-white"
            onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => { if (touchX.current == null) return; const dx = e.changedTouches[0].clientX - touchX.current; touchX.current = null; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); }}>
            {mainImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mainImg} alt={p.name} className="h-full w-full object-contain" fetchPriority="high" />
            ) : <NoImage name={p.name} big />}
            {p.inStock && (
              <button type="button" onClick={orderFromImage}
                className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-base font-bold text-white shadow-lg ring-2 ring-white/80 transition hover:brightness-110 active:scale-95">
                <Zap size={17} /> {t("অর্ডার")}
              </button>
            )}
            {off > 0 && <span className="absolute left-3 top-3 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">{t("{n}% ছাড়", { n: off })}</span>}
            {thumbs.length > 1 && (
              <>
                <button onClick={() => step(-1)} aria-label={t("আগের ছবি")} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white"><ChevronLeft size={22} /></button>
                <button onClick={() => step(1)} aria-label={t("পরের ছবি")} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white"><ChevronRight size={22} /></button>
                <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs text-white">{t.n(imgIdx + 1)}/{t.n(thumbs.length)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* তথ্য + বাটন */}
      <div className="min-w-0">
        {p.category && <Link href={`/category/${p.category.slug}`} className="text-sm font-medium text-brand hover:underline">{p.category.name}</Link>}
        <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{p.name}</h1>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-bold text-brand">{taka(unit)}</span>
          {off > 0 && <span className="text-lg text-red-500 line-through decoration-1">{taka(p.compareAtPrice!)}</span>}
          {off > 0 && <span className="text-sm font-semibold text-green-700">{t("সাশ্রয়")} {taka(p.compareAtPrice! - p.price)}</span>}
        </div>
        {(p.unit || (p.points ?? 0) > 0 || p.inStock) && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            {p.unit && <span className="rounded-full bg-gray-100 px-3 py-0.5 text-gray-700">{p.unit}</span>}
            {(p.points ?? 0) > 0 && <span className="rounded-full bg-accent px-3 py-0.5 font-semibold text-white">{t("+{n} পয়েন্ট", { n: p.points! })}</span>}
            {p.inStock && !p.lowStock && comboLeft !== 0 && <span className="flex items-center gap-1 text-green-700"><Check size={15} /> {t("স্টকে আছে")}</span>}
          </div>
        )}
        {p.shortDescription && <p className="mt-3 text-gray-700">{p.shortDescription}</p>}
        {!p.inStock && <p className="mt-3 font-semibold text-red-600">{t("দুঃখিত, প্রোডাক্টটি এখন স্টকে নেই")}</p>}
        {comboLeft == null && p.lowStock && <p className="mt-3 text-sm font-semibold text-orange-600">{t("মাত্র {n}টি বাকি আছে!", { n: p.lowStock })}</p>}
        {comboLeft != null && p.inStock && comboLeft <= 0 && <p className="mt-3 text-sm font-semibold text-red-600">{t("এই কালার/সাইজটি এখন স্টকে নেই, অন্যটা বাছাই করুন")}</p>}
        {comboLeft != null && comboLeft > 0 && comboLeft <= 5 && <p className="mt-3 text-sm font-semibold text-orange-600">{t("মাত্র {n}টি বাকি আছে!", { n: comboLeft })}</p>}

        {p.colors.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-sm"><span className="font-semibold">{t("কালার")}</span> · <span className="text-gray-600">{color?.name || t("একটা বাছাই করুন")}</span></div>
            <div className="flex flex-wrap gap-2.5">
              {p.colors.map((c) => {
                const out = left(c.id, sizeId) <= 0;
                return (
                <button key={c.id} onClick={() => pickColor(c)} title={out ? `${c.name} — ${t("স্টকে নেই")}` : c.name} aria-label={out ? `${c.name} — ${t("স্টকে নেই")}` : c.name} aria-pressed={c.id === colorId}
                  className={`relative rounded-full p-0.5 ring-2 ring-offset-2 transition ${c.id === colorId ? "ring-brand" : "ring-transparent hover:ring-gray-300"} ${out ? "opacity-40" : ""}`}>
                  {c.swatch || c.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={(c.swatch || c.image)!} alt="" className="h-11 w-11 rounded-full border border-gray-200 object-cover" />
                  ) : (
                    <span className="block h-11 w-11 rounded-full border border-gray-300" style={{ background: c.hex || "#eee" }} />
                  )}
                  {out && <span aria-hidden className="absolute left-1/2 top-1/2 h-0.5 w-12 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-gray-700" />}
                </button>
                );
              })}
            </div>
          </div>
        )}

        {p.sizes.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-sm"><span className="font-semibold">{t("সাইজ")}</span> · <span className="text-gray-600">{size?.name || t("একটা বাছাই করুন")}</span></div>
            <div className="flex flex-wrap gap-2">
              {p.sizes.map((s) => (
                <button key={s.id} onClick={() => { setSizeId(s.id); setErr(""); }} title={left(colorId, s.id) <= 0 ? t("স্টকে নেই") : undefined}
                  className={`min-w-12 rounded-full border-2 px-4 py-1.5 text-sm font-medium ${s.id === sizeId ? "border-brand bg-brand text-white" : "border-gray-200 hover:border-gray-400"} ${left(colorId, s.id) <= 0 ? "text-gray-400 line-through opacity-60" : ""}`}>
                  {s.name}{s.priceDiff ? <span className="ml-1 text-xs opacity-80">({s.priceDiff > 0 ? "+" : "−"}{taka(Math.abs(s.priceDiff))})</span> : null}
                </button>
              ))}
            </div>
          </div>
        )}

        {!!p.packs?.length && (
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold">{t("প্যাক বাছাই করুন — বেশি নিলে কম দাম")}</div>
            <PackPicker packs={p.packs} unitPrice={p.price} extra={size?.priceDiff ?? 0} qty={qty} onPick={setQty} />
          </div>
        )}

        <div className="mt-5 flex items-center gap-3">
          <span className="text-sm font-semibold">{t("পরিমাণ")}</span>
          <div className="flex items-center rounded-full border border-gray-300 bg-white">
            <button onClick={() => setQty(Math.max(1, qty - 1))} className="p-2.5" aria-label={t("কম")}><Minus size={16} /></button>
            <span className="w-8 text-center font-semibold">{t.n(qty)}</span>
            <button onClick={() => setQty(Math.min(50, qty + 1))} className="p-2.5" aria-label={t("বেশি")}><Plus size={16} /></button>
          </div>
        </div>

        {shownUps.length > 0 && (
          <div className="mt-6">
            <div className="mb-2 font-semibold">{t("একসাথে কিনুন, বিশেষ অফারে")} 🎁</div>
            <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
              {shownUps.map((u) => {
                const s = ups[u.id] || { on: false, colorId: null, sizeId: null };
                return (
                  <button key={u.id} type="button" onClick={() => setUps({ ...ups, [u.id]: { ...s, on: !s.on } })} aria-pressed={s.on}
                    className={`relative w-32 shrink-0 snap-start overflow-hidden rounded-xl border-2 bg-white text-left transition ${s.on ? "border-brand" : "border-gray-200 hover:border-gray-300"}`}>
                    <span className={`absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full shadow ${s.on ? "bg-brand text-white" : "bg-white text-gray-700"}`}>
                      {s.on ? <Check size={14} /> : <Plus size={14} />}
                    </span>
                    <span className="block aspect-square bg-gray-50">
                      {u.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={u.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : <NoImage name={u.name} />}
                    </span>
                    <span className="block p-2">
                      <span className="line-clamp-2 text-xs font-medium leading-snug">{u.name}</span>
                      <span className="mt-1 block text-sm font-bold text-brand">{taka(u.price)}</span>
                      {u.offer && <span className="mt-0.5 block text-[11px] font-semibold text-red-600">{u.offer}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
            {chosenUps.some((u) => u.colors.length || u.sizes.length) && (
              <div className="mt-2 space-y-2">
                {chosenUps.filter((u) => u.colors.length || u.sizes.length).map((u) => {
                  const s = ups[u.id];
                  const set = (patch: Partial<typeof s>) => setUps({ ...ups, [u.id]: { ...s, ...patch } });
                  return (
                    <div key={u.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1 truncate text-gray-600">{u.name}:</span>
                      {u.colors.length > 0 && (
                        <select className="input w-auto py-1 text-sm" value={s.colorId || ""} onChange={(e) => set({ colorId: e.target.value || null })} aria-label={`${u.name} — ${t("কালার")}`}>
                          <option value="">{t("কালার")}</option>
                          {u.colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      )}
                      {u.sizes.length > 0 && (
                        <select className="input w-auto py-1 text-sm" value={s.sizeId || ""} onChange={(e) => set({ sizeId: e.target.value || null })} aria-label={`${u.name} — ${t("সাইজ")}`}>
                          <option value="">{t("সাইজ")}</option>
                          {u.sizes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {chosenUps.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand/5 p-3 text-sm">
                <span>
                  <b>{t("বান্ডেল")}:</b> {t("এই প্রোডাক্ট + আরও {n}টি", { n: chosenUps.length })}
                  <span className="block text-xs text-gray-600">{t("অফারের ছাড় চেকআউটে নিজে থেকে বসবে")}</span>
                </span>
                <span className="text-lg font-bold text-brand">{taka(bundleTotal)}</span>
              </div>
            )}
          </div>
        )}

        {err && <p ref={errRef} className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button onClick={() => addAll(false)} disabled={!p.inStock} className="btn-primary rounded-full py-3.5 text-base">
            {added ? <><Check size={18} /> {t("কার্টে যোগ হয়েছে")}</> : <><ShoppingCart size={18} /> Add to Cart</>}
          </button>
          <button onClick={() => addAll(true)} disabled={!p.inStock} className="flex items-center justify-center gap-2 rounded-full border-2 border-accent bg-white py-3 text-base font-semibold text-accent transition hover:bg-accent hover:text-white disabled:opacity-50">
            <Zap size={18} /> Order Now
          </button>
        </div>
        {p.whatsapp && (
          <a href={`https://wa.me/${p.whatsapp.replace(/\D/g, "").replace(/^0/, "880")}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer"
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 font-semibold text-white">
            {t("WhatsApp-এ অর্ডার / প্রশ্ন করুন")}
          </a>
        )}
        {children}
        {p.sku && <p className="mt-4 text-xs text-gray-500">SKU: {p.sku}</p>}
      </div>
    </div>
  );
}
