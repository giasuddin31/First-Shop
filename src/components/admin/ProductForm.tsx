"use client";
import { useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { saveProduct } from "@/app/actions/admin/products";
import { SubmitButton } from "./ui";
import { MultiImages, SingleMedia } from "./MediaInput";
import RichText from "./RichText";
import { parsePacks, type Pack } from "@/lib/packs";

type Color = { id?: string; key?: string; name: string; nameEn?: string | null; hex?: string | null; swatch?: string | null; image?: string | null };
type Size = { id?: string; key?: string; name: string; priceDiff: number };
type Variant = { colorId: string; sizeId: string; stock: number };
type Upsell = { upsellId: string; offerType: string; offerValue: number };
type P = {
  id: string; name: string; slug: string; price: number; compareAtPrice: number | null; sku: string | null;
  nameEn?: string | null; unitEn?: string | null; shortDescriptionEn?: string | null; descriptionEn?: string | null;
  shortDescription: string | null; description: string | null; categoryId: string | null; unit?: string | null; points?: number;
  active: boolean; featured: boolean; trackStock: boolean; variantStock?: boolean; variants?: Variant[]; stock: number; allowBackorder: boolean; costPrice?: number | null; lowStockAlert?: number | null;
  videoUrl: string | null; whatsappButton: boolean; seoTitle: string | null; seoDescription: string | null; ogImage: string | null;
  packages?: unknown; images: string[]; colors: Color[]; sizes: Size[]; upsells: Upsell[]; suggested: string[];
};

const OFFERS = [
  ["NONE", "কোনো অফার নেই"], ["FREE_DELIVERY", "ফ্রি ডেলিভারি"], ["PERCENT", "% ছাড়"], ["FIXED", "নির্দিষ্ট টাকা ছাড়"], ["BUY2GET1", "Buy 2 Get 1 Free"],
];

function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="card p-5">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mb-3 text-xs text-gray-500">{hint}</p>}
      <div className={hint ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

function move<T>(list: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const n = [...list];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
}

export default function ProductForm({ product: p, categories, allProducts }: {
  product: P | null; categories: { id: string; name: string }[]; allProducts: { id: string; name: string; price: number }[];
}) {
  // key = সেভ হওয়া কালার/সাইজের id, নতুনগুলোর জন্য অস্থায়ী — ভ্যারিয়েন্ট স্টকের ঘর চেনার জন্য
  const [colors, setColors] = useState<Color[]>((p?.colors || []).map((c) => ({ ...c, key: c.id })));
  const [sizes, setSizes] = useState<Size[]>((p?.sizes || []).map((s) => ({ ...s, key: s.id })));
  const [variantStock, setVariantStock] = useState(p?.variantStock ?? false);
  const [vstock, setVstock] = useState<Record<string, { stock: number; orig: number }>>(() =>
    Object.fromEntries((p?.variants || []).map((v) => [`${v.colorId}|${v.sizeId}`, { stock: v.stock, orig: v.stock }])),
  );
  const [upsells, setUpsells] = useState<Upsell[]>(p?.upsells || []);
  const [packs, setPacks] = useState<Pack[]>(() => parsePacks(p?.packages));
  const setPack = (i: number, patch: Partial<Pack>) => setPacks(packs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const [suggested, setSuggested] = useState<string[]>(p?.suggested || []);
  const [noSuggest, setNoSuggest] = useState(p ? p.suggested.length === 0 : true);
  const [trackStock, setTrackStock] = useState(p?.trackStock ?? true);
  const name = (id: string) => allProducts.find((x) => x.id === id)?.name || "?";

  return (
    <form action={saveProduct} className="space-y-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <input type="hidden" name="colors" value={JSON.stringify(colors)} />
      <input type="hidden" name="sizes" value={JSON.stringify(sizes)} />
      <input type="hidden" name="variants" value={JSON.stringify(variantRows(colors, sizes, vstock))} />
      <input type="hidden" name="packages" value={JSON.stringify(packs.filter((x) => x.name.trim()))} />
      <input type="hidden" name="upsells" value={JSON.stringify(upsells)} />
      <input type="hidden" name="suggested" value={JSON.stringify(noSuggest ? [] : suggested)} />

      <Section title="মূল তথ্য">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">প্রোডাক্টের নাম *</label><input name="name" required defaultValue={p?.name} className="input" /></div>
          <div><label className="label">বিক্রয় মূল্য (৳) *</label><input name="price" type="number" min={0} required defaultValue={p?.price} className="input" /></div>
          <div><label className="label">MRP / আগের দাম (৳) — কেটে দেখাবে, ছাড় % নিজে হিসাব হবে</label><input name="compareAtPrice" type="number" min={0} defaultValue={p?.compareAtPrice ?? ""} className="input" /></div>
          <div><label className="label">ক্যাটাগরি</label>
            <select name="categoryId" defaultValue={p?.categoryId || ""} className="input">
              <option value="">— কোনোটি না —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div><label className="label">SKU / কোড</label><input name="sku" defaultValue={p?.sku || ""} className="input" /></div>
          <div><label className="label">ইউনিট / পরিমাণ (যেমন ৫ লিটার, ১ কেজি)</label><input name="unit" maxLength={40} defaultValue={p?.unit || ""} className="input" /></div>
          <div><label className="label">পয়েন্ট (কার্ডে &quot;+১ পয়েন্ট&quot; ব্যাজ, ০ = দেখাবে না)</label><input name="points" type="number" min={0} max={100000} defaultValue={p?.points ?? 0} className="input" /></div>
          <div className="sm:col-span-2"><label className="label">ছোট বর্ণনা (প্রোডাক্ট কার্ডে এক লাইনে ও দামের নিচে দেখাবে)</label><textarea name="shortDescription" rows={2} defaultValue={p?.shortDescription || ""} className="input" /></div>
          <div className="flex flex-wrap gap-5 text-sm sm:col-span-2">
            <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> চালু (সাইটে দেখাবে)</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={p?.featured} /> হোমপেজে আগে দেখাও</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="whatsappButton" defaultChecked={p?.whatsappButton ?? true} /> WhatsApp অর্ডার বাটন</label>
          </div>
        </div>
      </Section>

      <Section title="ছবি">
        <MultiImages name="images" defaultValue={p?.images || []} />
      </Section>

      <Section title="বিস্তারিত বর্ণনা">
        <RichText name="description" defaultValue={p?.description} />
      </Section>

      <Section title="ইংরেজি (English) — সাইট ইংরেজিতে দেখলে" hint="কাস্টমার হেডারে EN চাপলে এগুলো দেখাবে। খালি রাখলে বাংলাটাই দেখাবে (ইউনিট নিজে থেকে বদলায়, যেমন ৫ লিটার → 5 L)।">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">প্রোডাক্টের নাম (English)</label><input name="nameEn" maxLength={200} defaultValue={p?.nameEn || ""} className="input" placeholder="যেমন: Mustard Oil" /></div>
          <div><label className="label">ইউনিট (English)</label><input name="unitEn" maxLength={40} defaultValue={p?.unitEn || ""} className="input" placeholder="যেমন: 5 L, 1 kg" /></div>
          <div className="sm:col-span-2"><label className="label">ছোট বর্ণনা (English)</label><textarea name="shortDescriptionEn" rows={2} defaultValue={p?.shortDescriptionEn || ""} className="input" /></div>
          <div className="sm:col-span-2"><label className="label">বিস্তারিত বর্ণনা (English)</label><RichText name="descriptionEn" defaultValue={p?.descriptionEn} /></div>
        </div>
      </Section>

      <Section title="ডিটেইলস ভিডিও" hint="YouTube/Facebook ভিডিওর লিংক পেস্ট করুন, অথবা MP4 আপলোড করুন">
        <VideoField defaultValue={p?.videoUrl || ""} />
      </Section>

      <Section title="কালার ভ্যারিয়েন্ট" hint="প্রতিটা কালারের জন্য সোয়াচ (ছোট ছবি বা রং) আর বড় ছবি দিন — কাস্টমার কালারে ক্লিক করলে বড় ছবিটি দেখাবে">
        <div className="space-y-3">
          {colors.map((c, i) => (
            <div key={c.id || i} className="grid items-end gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
              <div className="grid gap-2 sm:grid-cols-2">
                <div><label className="label">কালারের নাম</label><input value={c.name} onChange={(e) => setColors(colors.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} className="input" placeholder="যেমন: লাল" /></div>
                <div><label className="label">English</label><input value={c.nameEn || ""} onChange={(e) => setColors(colors.map((x, k) => (k === i ? { ...x, nameEn: e.target.value } : x)))} className="input" placeholder="যেমন: Red" /></div>
              </div>
              <div><label className="label">রং</label><input type="color" value={c.hex || "#cccccc"} onChange={(e) => setColors(colors.map((x, k) => (k === i ? { ...x, hex: e.target.value } : x)))} className="h-10 w-14 rounded border" /></div>
              <SingleMedia label="সোয়াচ ছবি" defaultValue={c.swatch} onChange={(v) => setColors((cs) => cs.map((x, k) => (k === i ? { ...x, swatch: v } : x)))} />
              <SingleMedia label="বড় ছবি" defaultValue={c.image} onChange={(v) => setColors((cs) => cs.map((x, k) => (k === i ? { ...x, image: v } : x)))} />
              <div className="flex gap-1 pb-2">
                <button type="button" onClick={() => setColors(move(colors, i, -1))}><ArrowUp size={16} /></button>
                <button type="button" onClick={() => setColors(move(colors, i, 1))}><ArrowDown size={16} /></button>
                <button type="button" onClick={() => setColors(colors.filter((_, k) => k !== i))} className="text-red-600"><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setColors([...colors, { name: "", key: newKey() }])} className="btn-outline text-sm"><Plus size={14} /> কালার যোগ</button>
        </div>
      </Section>

      <Section title="সাইজ ভ্যারিয়েন্ট" hint="কোনো সাইজের দাম বেশি/কম হলে 'দাম পার্থক্য' দিন (যেমন XL = 50)">
        <div className="space-y-2">
          {sizes.map((s, i) => (
            <div key={s.id || i} className="flex items-center gap-2">
              <input value={s.name} onChange={(e) => setSizes(sizes.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} className="input max-w-40" placeholder="M / L / 42" />
              <input type="number" value={s.priceDiff} onChange={(e) => setSizes(sizes.map((x, k) => (k === i ? { ...x, priceDiff: Math.round(Number(e.target.value) || 0) } : x)))} className="input max-w-32" title="দাম পার্থক্য" />
              <button type="button" onClick={() => setSizes(move(sizes, i, -1))}><ArrowUp size={16} /></button>
              <button type="button" onClick={() => setSizes(move(sizes, i, 1))}><ArrowDown size={16} /></button>
              <button type="button" onClick={() => setSizes(sizes.filter((_, k) => k !== i))} className="text-red-600"><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" onClick={() => setSizes([...sizes, { name: "", priceDiff: 0, key: newKey() }])} className="btn-outline text-sm"><Plus size={14} /> সাইজ যোগ</button>
        </div>
      </Section>

      <Section title="স্টক / ইনভেন্টরি">
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="trackStock" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} /> স্টক হিসাব রাখুন</label>
          {trackStock && (colors.length > 0 || sizes.length > 0) && (
            <label className="flex items-center gap-2"><input type="checkbox" name="variantStock" checked={variantStock} onChange={(e) => setVariantStock(e.target.checked)} /> কালার/সাইজ অনুযায়ী আলাদা স্টক</label>
          )}
          {trackStock && !(variantStock && (colors.length > 0 || sizes.length > 0)) && <label className="flex items-center gap-2">স্টকে আছে <input name="stock" type="number" defaultValue={p?.stock ?? 0} className="input w-28" /><input type="hidden" name="stockOrig" value={p?.stock ?? 0} /></label>}
          {trackStock && <label className="flex items-center gap-2" title="খালি রাখলে স্টক পেজের সেটিংসের সংখ্যা">এর কম হলে &quot;স্টক কম&quot; <input name="lowStockAlert" type="number" min={0} defaultValue={p?.lowStockAlert ?? ""} placeholder="ডিফল্ট" className="input w-24" /></label>}
          <label className="flex items-center gap-2" title="শুধু অ্যাডমিন দেখবে">কেনা দাম (৳) <input name="costPrice" type="number" min={0} defaultValue={p?.costPrice ?? ""} placeholder="ঐচ্ছিক" className="input w-28" /></label>
          {trackStock && <label className="flex items-center gap-2"><input type="checkbox" name="allowBackorder" defaultChecked={p?.allowBackorder} /> স্টক শেষ হলেও অর্ডার নিন (প্রি-অর্ডার)</label>}
        </div>
        {trackStock && variantStock && (colors.length > 0 || sizes.length > 0) && (
          <VariantGrid colors={colors} sizes={sizes} value={vstock} onChange={setVstock} />
        )}
        <p className="mt-2 text-xs text-gray-500">স্টক ০ হলে প্রোডাক্টে &quot;স্টক আউট&quot; দেখাবে এবং অর্ডার বাটন বন্ধ থাকবে। অর্ডার ক্যান্সেল/রিটার্ন করলে স্টক নিজে থেকে ফেরত যোগ হয়।</p>
      </Section>

      <Section title="প্যাক / কম্বো দাম" hint="যেমন: কম্বো — ২ পিস ৯০০ টাকা, ফ্যামিলি প্যাক — ৪ পিস ১৭০০ টাকা। প্রোডাক্ট পেজ ও ল্যান্ডিং পেজে বাটন হিসেবে দেখাবে, দাম নিজে থেকে বসবে। ১ পিসের বাটন এমনিতেই থাকে।">
        <div className="space-y-2">
          {packs.map((x, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2">
              <label className="w-44 text-xs text-gray-500">প্যাকের নাম<input value={x.name} onChange={(e) => setPack(i, { name: e.target.value })} maxLength={60} placeholder="যেমন: কম্বো" className="input text-sm text-gray-900" /></label>
              <label className="w-36 text-xs text-gray-500">English<input value={x.nameEn || ""} onChange={(e) => setPack(i, { nameEn: e.target.value })} maxLength={60} placeholder="Combo" className="input text-sm text-gray-900" /></label>
              <label className="w-20 text-xs text-gray-500">কয় পিস<input type="number" min={1} max={50} value={x.qty} onChange={(e) => setPack(i, { qty: Math.min(50, Math.max(1, Math.round(Number(e.target.value) || 1))) })} className="input text-sm text-gray-900" /></label>
              <label className="w-28 text-xs text-gray-500">প্যাকের মোট দাম (৳)<input type="number" min={0} value={x.price} onChange={(e) => setPack(i, { price: Math.max(0, Math.round(Number(e.target.value) || 0)) })} className="input text-sm text-gray-900" /></label>
              <button type="button" onClick={() => setPacks(packs.filter((_, k) => k !== i))} className="pb-2.5 text-red-600" aria-label="প্যাক মুছুন"><Trash2 size={16} /></button>
            </div>
          ))}
          {packs.length < 8 && <button type="button" onClick={() => setPacks([...packs, { name: ["কম্বো", "ফ্যামিলি প্যাক"][packs.length] ?? "", nameEn: ["Combo", "Family pack"][packs.length] ?? "", qty: [2, 4][packs.length] ?? 5, price: (p?.price ?? 0) * ([2, 4][packs.length] ?? 5) }])} className="btn-outline text-sm"><Plus size={14} /> প্যাক যোগ</button>}
        </div>
      </Section>

      <Section title="আপসেল (সাথে নেওয়ার অফার)" hint="প্রোডাক্ট পেজে 'সাথে নিন' বক্সে দেখাবে। কাস্টমার নিলে নিচের অফার প্রযোজ্য হবে। Buy 2 Get 1 = ঐ প্রোডাক্ট ৩টা নিলে ১টা ফ্রি।">
        <div className="space-y-2">
          {upsells.map((u, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select value={u.upsellId} onChange={(e) => setUpsells(upsells.map((x, k) => (k === i ? { ...x, upsellId: e.target.value } : x)))} className="input max-w-xs">
                {allProducts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              <select value={u.offerType} onChange={(e) => setUpsells(upsells.map((x, k) => (k === i ? { ...x, offerType: e.target.value } : x)))} className="input max-w-48">
                {OFFERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {(u.offerType === "PERCENT" || u.offerType === "FIXED") && (
                <input type="number" min={0} value={u.offerValue} onChange={(e) => setUpsells(upsells.map((x, k) => (k === i ? { ...x, offerValue: Math.round(Number(e.target.value) || 0) } : x)))} className="input w-24" placeholder={u.offerType === "PERCENT" ? "%" : "৳"} />
              )}
              <button type="button" onClick={() => setUpsells(upsells.filter((_, k) => k !== i))} className="text-red-600"><Trash2 size={16} /></button>
            </div>
          ))}
          {allProducts.length > 0 && <button type="button" onClick={() => setUpsells([...upsells, { upsellId: allProducts[0].id, offerType: "NONE", offerValue: 0 }])} className="btn-outline text-sm"><Plus size={14} /> আপসেল যোগ</button>}
        </div>
      </Section>

      <Section title="সাজেস্টেড প্রোডাক্ট" hint="প্রোডাক্ট পেজের নিচে 'আপনার পছন্দ হতে পারে' অংশে দেখাবে">
        <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={noSuggest} onChange={(e) => setNoSuggest(e.target.checked)} /> None — কোনো সাজেস্টেড প্রোডাক্ট দেখাবে না</label>
        {!noSuggest && (
          <div className="space-y-2">
            {suggested.map((s, i) => (
              <div key={s} className="flex items-center gap-2 text-sm">
                <span className="flex-1 rounded border px-3 py-1.5">{name(s)}</span>
                <button type="button" onClick={() => setSuggested(move(suggested, i, -1))}><ArrowUp size={16} /></button>
                <button type="button" onClick={() => setSuggested(move(suggested, i, 1))}><ArrowDown size={16} /></button>
                <button type="button" onClick={() => setSuggested(suggested.filter((x) => x !== s))} className="text-red-600"><Trash2 size={16} /></button>
              </div>
            ))}
            <select className="input max-w-sm" value="" onChange={(e) => e.target.value && setSuggested([...suggested, e.target.value])}>
              <option value="">+ প্রোডাক্ট যোগ করুন</option>
              {allProducts.filter((x) => !suggested.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        )}
      </Section>

      <Section title="SEO (গুগল ও শেয়ার)">
        <div className="grid gap-4">
          <div><label className="label">URL (slug)</label>
            <div className="flex items-center gap-1 text-sm text-gray-500">/product/<input name="slug" defaultValue={p?.slug || ""} placeholder="খালি রাখলে নাম থেকে তৈরি হবে" className="input" /></div>
          </div>
          <div><label className="label">মেটা টাইটেল</label><input name="seoTitle" defaultValue={p?.seoTitle || ""} maxLength={70} className="input" /></div>
          <div><label className="label">মেটা ডেসক্রিপশন</label><textarea name="seoDescription" rows={2} maxLength={170} defaultValue={p?.seoDescription || ""} className="input" /></div>
          <SingleMedia name="ogImage" label="শেয়ার ইমেজ (Facebook-এ শেয়ার করলে যে ছবি দেখাবে)" defaultValue={p?.ogImage} />
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-4 border-t bg-white/95 p-4 backdrop-blur lg:-mx-6 lg:px-6">
        <SubmitButton>প্রোডাক্ট সেভ করুন</SubmitButton>
      </div>
    </form>
  );
}

function VideoField({ defaultValue }: { defaultValue: string }) {
  const [v, setV] = useState(defaultValue);
  return (
    <div className="space-y-2">
      <input name="videoUrl" value={v} onChange={(e) => setV(e.target.value)} className="input" placeholder="https://youtube.com/watch?v=..." />
      <SingleMedia key={v ? "has" : "none"} accept="video/mp4,video/webm" label="অথবা ভিডিও আপলোড (সর্বোচ্চ 100MB)" defaultValue={/^\/uploads\//.test(v) ? v : ""} onChange={(x) => setV(x)} />
    </div>
  );
}

let keySeq = 0;
const newKey = () => `new-${Date.now().toString(36)}-${keySeq++}`;
const cellKey = (c?: { key?: string } | null, s?: { key?: string } | null) => `${c?.key ?? ""}|${s?.key ?? ""}`;

/** সার্ভারে যায় কালার/সাইজের ক্রম (index) দিয়ে — নতুন কালারের id সেভের আগে থাকে না */
function variantRows(colors: Color[], sizes: Size[], value: Record<string, { stock: number; orig: number }>) {
  const cs: (Color | null)[] = colors.length ? colors : [null];
  const ss: (Size | null)[] = sizes.length ? sizes : [null];
  return cs.flatMap((c, ci) => ss.map((s, si) => {
    const v = value[cellKey(c, s)] ?? { stock: 0, orig: 0 };
    return { c: c ? ci : -1, s: s ? si : -1, stock: v.stock, orig: v.orig };
  }));
}

/** কালার × সাইজের টেবিল — প্রতিটা ঘরে সেই জোড়ার স্টক */
function VariantGrid({ colors, sizes, value, onChange }: {
  colors: Color[]; sizes: Size[];
  value: Record<string, { stock: number; orig: number }>;
  onChange: (v: Record<string, { stock: number; orig: number }>) => void;
}) {
  const cs: (Color | null)[] = colors.length ? colors : [null];
  const ss: (Size | null)[] = sizes.length ? sizes : [null];
  const total = cs.reduce((t, c) => t + ss.reduce((u, s) => u + (value[cellKey(c, s)]?.stock ?? 0), 0), 0);
  const cell = (c: Color | null, s: Size | null) => {
    const k = cellKey(c, s);
    const v = value[k] ?? { stock: 0, orig: 0 };
    return (
      <input type="number" value={v.stock} aria-label={[c?.name, s?.name].filter(Boolean).join(" / ") || "স্টক"}
        onChange={(e) => onChange({ ...value, [k]: { ...v, stock: Math.round(Number(e.target.value) || 0) } })}
        className={`input w-20 py-1 ${v.stock <= 0 ? "border-red-300 text-red-600" : ""}`} />
    );
  };
  return (
    <div id="variant-stock" className="mt-4 overflow-x-auto">
      <table className="text-sm">
        <thead>
          <tr className="text-left text-xs text-gray-500">
            <th className="pr-3">{colors.length && sizes.length ? "কালার / সাইজ" : colors.length ? "কালার" : "সাইজ"}</th>
            {colors.length && sizes.length ? sizes.map((s, i) => <th key={s.key ?? i} className="px-1">{s.name || "—"}</th>) : <th className="px-1">স্টক</th>}
          </tr>
        </thead>
        <tbody>
          {colors.length && sizes.length
            ? colors.map((c, i) => (
              <tr key={c.key ?? i}><td className="pr-3 font-medium">{c.name || "—"}</td>{sizes.map((s, j) => <td key={s.key ?? j} className="px-1 py-0.5">{cell(c, s)}</td>)}</tr>
            ))
            : (colors.length ? cs : ss).map((x, i) => (
              <tr key={x?.key ?? i}><td className="pr-3 font-medium">{x?.name || "—"}</td><td className="px-1 py-0.5">{colors.length ? cell(x as Color, null) : cell(null, x as Size)}</td></tr>
            ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-gray-500">মোট স্টক: <b>{total}</b> (নিজে থেকে যোগ হয়)। যে কালার/সাইজ শেষ, কাস্টমার সেটা বাছাই করতে পারবে না। নতুন কালার/সাইজ যোগ করলে এখানে ঘর আসে, মুছলে সেই স্টক বাদ যায়।</p>
    </div>
  );
}
