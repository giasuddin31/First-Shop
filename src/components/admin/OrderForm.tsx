"use client";
import { useMemo, useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { submitManualOrder } from "@/app/actions/admin/orders";
import type { ManualOrderInput } from "@/lib/manual-order";
import { taka } from "@/lib/format";

export type FormProduct = {
  id: string; name: string; sku: string | null; price: number; stock: number | null;
  colors: { id: string; name: string }[]; sizes: { id: string; name: string; priceDiff: number }[];
};
export type FormLine = {
  itemId?: string | null; productId: string | null; name: string; colorId: string | null; sizeId: string | null;
  /** পুরনো লাইনে সেভ থাকা নাম — প্রোডাক্ট মুছে গেলেও দেখানোর জন্য */
  label?: string; quantity: number; unitPrice: number; discount: number;
};
type Location = { id: string; name: string; zone: string; charge: number };
export type OrderFormInitial = {
  id?: string; abandonedId?: string; name: string; phone: string; address: string; notes: string;
  locationId: string; district?: string; deliveryCharge: number; discount: number; source?: string; lines: FormLine[];
};

const SOURCES: [string, string][] = [["phone", "ফোন"], ["facebook", "Facebook"], ["whatsapp", "WhatsApp"], ["shop", "দোকান"], ["other", "অন্য"]];
const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));

/** হাতে অর্ডার তৈরি / অর্ডারের প্রোডাক্ট এডিট */
export default function OrderForm({ initial, products, locations }: { initial: OrderFormInitial; products: FormProduct[]; locations: Location[] }) {
  const [f, setF] = useState(initial);
  const [q, setQ] = useState("");
  const [confirmed, setConfirmed] = useState(true);
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? products.filter((p) => p.name.toLowerCase().includes(s) || p.sku?.toLowerCase().includes(s)).slice(0, 8) : [];
  }, [q, products]);

  const setLine = (i: number, patch: Partial<FormLine>) => setF((s) => ({ ...s, lines: s.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  function addProduct(p: FormProduct) {
    setF((s) => ({ ...s, lines: [...s.lines, { productId: p.id, name: p.name, colorId: p.colors.length === 1 ? p.colors[0].id : null, sizeId: p.sizes.length === 1 ? p.sizes[0].id : null, quantity: 1, unitPrice: p.price + (p.sizes.length === 1 ? p.sizes[0].priceDiff : 0), discount: 0 }] }));
    setQ("");
  }
  const subtotal = f.lines.reduce((s, l) => s + Math.max(0, l.unitPrice * l.quantity - l.discount), 0);
  const total = subtotal - f.discount + f.deliveryCharge;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await submitManualOrder({
        id: f.id, abandonedId: f.abandonedId, name: f.name, phone: f.phone, address: f.address, notes: f.notes,
        locationId: f.locationId || null, deliveryCharge: f.deliveryCharge, discount: f.discount, confirmed,
        source: f.source as ManualOrderInput["source"],
        lines: f.lines.map(({ itemId, productId, colorId, sizeId, quantity, unitPrice, discount }) => ({ itemId, productId, colorId, sizeId, quantity, unitPrice, discount })),
      });
      if (r?.error) setError(r.error);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">প্রোডাক্ট</h2>
          <div className="relative">
            <input value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="প্রোডাক্টের নাম বা SKU লিখে খুঁজুন…" aria-label="প্রোডাক্ট খুঁজুন"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (found[0]) addProduct(found[0]); } }} />
            {q.trim() && (
              <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-white shadow-lg">
                {found.map((p) => (
                  <li key={p.id}><button type="button" onClick={() => addProduct(p)} className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-100">
                    <span>{p.name}</span><span className="shrink-0 text-gray-500">{taka(p.price)}{p.stock != null && ` · স্টক ${p.stock}`}</span>
                  </button></li>
                ))}
                {!found.length && <li className="px-3 py-2 text-sm text-gray-500">কিছু পাওয়া যায়নি</li>}
              </ul>
            )}
          </div>
          <div className="mt-3 divide-y">
            {f.lines.map((l, i) => {
              const p = l.productId ? byId.get(l.productId) : undefined;
              return (
                <div key={i} className="flex flex-wrap items-end gap-2 py-3 text-sm">
                  <div className="min-w-48 flex-1">
                    <div className="font-medium">{l.name}</div>
                    {p ? (
                      <div className="mt-1 flex gap-2">
                        {p.colors.length > 0 && (
                          <select aria-label="কালার" value={l.colorId || ""} onChange={(e) => setLine(i, { colorId: e.target.value || null })} className="input w-auto py-1">
                            <option value="">কালার</option>{p.colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        )}
                        {p.sizes.length > 0 && (
                          <select aria-label="সাইজ" value={l.sizeId || ""} className="input w-auto py-1" onChange={(e) => {
                            const diff = (id: string | null) => p.sizes.find((s) => s.id === id)?.priceDiff ?? 0;
                            setLine(i, { sizeId: e.target.value || null, unitPrice: Math.max(0, l.unitPrice - diff(l.sizeId) + diff(e.target.value)) });
                          }}>
                            <option value="">সাইজ</option>{p.sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                          </select>
                        )}
                      </div>
                    ) : l.label && <div className="text-xs text-gray-500">{l.label}</div>}
                  </div>
                  <label className="w-20 text-xs text-gray-500">পরিমাণ<input type="number" min={1} value={l.quantity} onChange={(e) => setLine(i, { quantity: Math.max(1, num(e.target.value)) })} className="input py-1 text-sm text-gray-900" /></label>
                  <label className="w-24 text-xs text-gray-500">দাম (৳)<input type="number" min={0} value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: num(e.target.value) })} className="input py-1 text-sm text-gray-900" /></label>
                  <label className="w-24 text-xs text-gray-500">ছাড় (৳)<input type="number" min={0} value={l.discount} onChange={(e) => setLine(i, { discount: num(e.target.value) })} className="input py-1 text-sm text-gray-900" /></label>
                  <div className="w-20 pb-1.5 text-right font-semibold">{taka(Math.max(0, l.unitPrice * l.quantity - l.discount))}</div>
                  <button type="button" onClick={() => setF((s) => ({ ...s, lines: s.lines.filter((_, k) => k !== i) }))} className="pb-2 text-red-600" aria-label="সরান"><Trash2 size={16} /></button>
                </div>
              );
            })}
            {!f.lines.length && <p className="py-6 text-center text-sm text-gray-500">উপরে নাম লিখে প্রোডাক্ট যোগ করুন</p>}
          </div>
        </section>

        <section className="card grid gap-3 p-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">কাস্টমার</h2>
          <div><label className="label" htmlFor="of-name">নাম *</label><input id="of-name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="input" /></div>
          <div><label className="label" htmlFor="of-phone">মোবাইল *</label><input id="of-phone" required inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className="input" placeholder="01XXXXXXXXX" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="of-address">ঠিকানা *</label><input id="of-address" required value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} className="input" /></div>
          <div><label className="label" htmlFor="of-loc">জেলা/এলাকা *</label>
            <select id="of-loc" required={!f.id} value={f.locationId} className="input" onChange={(e) => {
              const l = locations.find((x) => x.id === e.target.value);
              setF({ ...f, locationId: e.target.value, deliveryCharge: l ? l.charge : f.deliveryCharge });
            }}>
              <option value="">{f.id && f.district ? `${f.district} (আগেরটাই)` : "-- সিলেক্ট করুন --"}</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name} — {taka(l.charge)}</option>)}
            </select>
          </div>
          <div><label className="label" htmlFor="of-notes">নোট</label><input id="of-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className="input" /></div>
        </section>
      </div>

      <aside className="card h-fit space-y-3 p-4 text-sm lg:sticky lg:top-20">
        <div className="flex justify-between"><span>সাবটোটাল</span><b>{taka(subtotal)}</b></div>
        <label className="flex items-center justify-between gap-3">ছাড় (৳)<input type="number" min={0} value={f.discount} onChange={(e) => setF({ ...f, discount: num(e.target.value) })} className="input w-28 py-1 text-right" /></label>
        <label className="flex items-center justify-between gap-3">ডেলিভারি চার্জ (৳)<input type="number" min={0} value={f.deliveryCharge} onChange={(e) => setF({ ...f, deliveryCharge: num(e.target.value) })} className="input w-28 py-1 text-right" /></label>
        <div className="flex justify-between border-t pt-2 text-base font-bold"><span>মোট</span><span>{taka(total)}</span></div>
        {!f.id && (
          <>
            <label className="flex items-center justify-between gap-3">অর্ডার এসেছে<select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} className="input w-28 py-1">{SOURCES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> কাস্টমার কনফার্ম করেছেন</label>
          </>
        )}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
        <button disabled={saving || !f.lines.length} className="btn-primary w-full">{saving && <Loader2 size={16} className="animate-spin" />} {f.id ? "অর্ডার আপডেট করুন" : "অর্ডার তৈরি করুন"}</button>
        <p className="text-xs text-gray-500">স্টক নিজে থেকে কমবে বা ফেরত যাবে।</p>
      </aside>
    </form>
  );
}
