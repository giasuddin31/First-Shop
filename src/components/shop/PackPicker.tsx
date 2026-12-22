"use client";
import { packSaving, type Pack } from "@/lib/packs";
import { taka } from "@/lib/format";
import { useT } from "./LangProvider";

/** প্যাক বাছাইয়ের বাটন (১ পিস / কম্বো / ফ্যামিলি প্যাক) — চাপলে পরিমাণ বসে, ছাড় সার্ভার হিসাব করে */
export default function PackPicker({ packs, unitPrice, extra = 0, qty, onPick }: {
  packs?: Pack[]; unitPrice: number; /** সাইজের বাড়তি দাম (প্রতি পিস) */ extra?: number; qty: number; onPick: (qty: number) => void;
}) {
  const t = useT();
  if (!packs?.length) return null;
  const options = packs.some((p) => p.qty === 1) ? packs : [{ name: t("১ পিস"), qty: 1, price: unitPrice }, ...packs];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {options.map((p) => {
        const save = packSaving(unitPrice, packs, p.qty);
        const full = (unitPrice + extra) * p.qty;
        return (
          <button key={`${p.qty}-${p.name}`} type="button" onClick={() => onPick(p.qty)} aria-pressed={qty === p.qty}
            className={`rounded-xl border-2 bg-white p-2.5 text-left text-sm transition ${qty === p.qty ? "border-brand bg-brand/5" : "border-gray-200 hover:border-gray-400"}`}>
            <span className="block font-semibold">{p.name}{p.qty > 1 && ` (${t("{n} পিস", { n: p.qty })})`}</span>
            <span className="block text-xs text-gray-500">{t("প্রতি পিস")} {taka((full - save) / p.qty)}</span>
            <span className="mt-1 block font-bold text-brand">{taka(full - save)}</span>
            {save > 0 && <span className="block text-xs font-semibold text-green-700">{t("সাশ্রয়")} {taka(save)}</span>}
          </button>
        );
      })}
    </div>
  );
}
