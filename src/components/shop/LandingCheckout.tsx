"use client";
import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import CheckoutForm, { type CheckoutLine, type Location } from "./CheckoutForm";
import { taka } from "@/lib/format";
import { useT } from "./LangProvider";

type LP = {
  id: string; slug: string; name: string; price: number; compareAtPrice: number | null; image: string | null;
  colors: { id: string; name: string; image: string | null; hex: string | null; swatch: string | null }[];
  sizes: { id: string; name: string; priceDiff: number }[];
  inStock: boolean; preselected: boolean;
};
type Pick = { on: boolean; qty: number; colorId: string | null; sizeId: string | null };

/** ল্যান্ডিং পেজের প্রোডাক্ট বাছাই + গ্লোবাল চেকআউট */
export default function LandingCheckout({ products, locations, texts, landingSlug }: {
  products: LP[]; locations: Location[]; texts: { title: string; buttonText: string; note: string }; landingSlug: string;
}) {
  const t = useT();
  const [picks, setPicks] = useState<Record<string, Pick>>(() =>
    Object.fromEntries(
      products.map((p) => [p.id, {
        on: p.inStock && (p.preselected || products.length === 1),
        qty: 1,
        colorId: p.colors.length === 1 ? p.colors[0].id : null,
        sizeId: p.sizes.length === 1 ? p.sizes[0].id : null,
      }]),
    ),
  );
  const set = (id: string, patch: Partial<Pick>) => setPicks((s) => ({ ...s, [id]: { ...s[id], ...patch } }));

  const lines: CheckoutLine[] = useMemo(
    () =>
      products
        .filter((p) => picks[p.id]?.on)
        .map((p) => {
          const k = picks[p.id];
          const c = p.colors.find((x) => x.id === k.colorId);
          const s = p.sizes.find((x) => x.id === k.sizeId);
          return {
            key: [p.id, k.colorId, k.sizeId].join("|"),
            productId: p.id, name: p.name, image: c?.image || p.image, price: p.price + (s?.priceDiff ?? 0),
            colorId: c?.id ?? null, colorName: c?.name ?? null, sizeId: s?.id ?? null, sizeName: s?.name ?? null,
            quantity: k.qty, upsellOf: null,
          };
        }),
    [products, picks],
  );

  return (
    <div>
      {products.length > 0 && (
        <div className="card mb-6 p-5">
          <h2 className="mb-4 text-lg font-bold">{t("প্রোডাক্ট বাছাই করুন")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {products.map((p) => {
              const k = picks[p.id];
              return (
                <div key={p.id} className={`rounded-xl border-2 p-3 ${k.on ? "border-brand bg-brand/5" : "border-gray-200"} ${!p.inStock ? "opacity-50" : ""}`}>
                  <label className="flex cursor-pointer items-center gap-3">
                    <input type="checkbox" disabled={!p.inStock} checked={k.on} onChange={(e) => set(p.id, { on: e.target.checked })} className="h-5 w-5 accent-[var(--brand)]" />
                    {p.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={(p.colors.find((c) => c.id === k.colorId)?.image) || p.image} alt="" className="h-16 w-16 rounded-lg object-cover" />
                    )}
                    <div className="flex-1">
                      <div className="font-medium">{p.name}</div>
                      <div>
                        <span className="font-bold text-brand">{taka(p.price)}</span>
                        {p.compareAtPrice && p.compareAtPrice > p.price && <span className="ml-2 text-sm text-gray-400 line-through">{taka(p.compareAtPrice)}</span>}
                      </div>
                      {!p.inStock && <div className="text-xs text-red-600">{t("স্টক আউট")}</div>}
                    </div>
                  </label>
                  {k.on && (
                    <div className="mt-3 space-y-2 pl-8">
                      {p.colors.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {p.colors.map((c) => (
                            <button type="button" key={c.id} onClick={() => set(p.id, { colorId: c.id })} className={`flex items-center gap-1 rounded-lg border-2 px-2 py-1 text-xs ${k.colorId === c.id ? "border-brand" : "border-gray-200"}`}>
                              {c.swatch || c.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={(c.swatch || c.image)!} alt="" className="h-5 w-5 rounded object-cover" />
                              ) : <span className="h-4 w-4 rounded-full border" style={{ background: c.hex || "#eee" }} />}
                              {c.name}
                            </button>
                          ))}
                        </div>
                      )}
                      {p.sizes.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {p.sizes.map((s) => (
                            <button type="button" key={s.id} onClick={() => set(p.id, { sizeId: s.id })} className={`rounded-lg border-2 px-3 py-1 text-xs font-medium ${k.sizeId === s.id ? "border-brand bg-brand text-white" : "border-gray-200"}`}>{s.name}</button>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-sm">
                        {t("পরিমাণ")}:
                        <div className="flex items-center rounded border border-gray-300 bg-white">
                          <button type="button" onClick={() => set(p.id, { qty: Math.max(1, k.qty - 1) })} className="p-1"><Minus size={14} /></button>
                          <span className="w-7 text-center">{k.qty}</span>
                          <button type="button" onClick={() => set(p.id, { qty: Math.min(50, k.qty + 1) })} className="p-1"><Plus size={14} /></button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <CheckoutForm
        lines={lines}
        locations={locations}
        texts={texts}
        landingSlug={landingSlug}
        onQty={(key, q) => {
          const id = key.split("|")[0];
          set(id, { qty: Math.max(1, Math.min(50, q)) });
        }}
        onRemove={(key) => set(key.split("|")[0], { on: false })}
      />
    </div>
  );
}
