// প্যাক/কম্বো দাম: ১ পিস ৫০০, কম্বো ২ পিস ৯০০, ফ্যামিলি ৪ পিস ১৭০০ — প্রোডাক্ট ফর্মে সেট হয়, দাম বসায় সার্ভার (pricing.ts)
export type Pack = { name: string; nameEn?: string | null; qty: number; price: number };

export function parsePacks(v: unknown): Pack[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is Pack => !!x && typeof x === "object" && typeof x.name === "string" && Number.isInteger(x.qty) && x.qty >= 1 && x.qty <= 50 && Number.isInteger(x.price) && x.price >= 0)
    .sort((a, b) => a.qty - b.qty);
}

/** মোট `qty` পিস নিলে প্যাকের কারণে কত টাকা কম — কাস্টমারের জন্য সবচেয়ে লাভের প্যাকগুলো মিলিয়ে */
export function packSaving(unitPrice: number, packs: Pack[], qty: number) {
  const best = [0];
  for (let q = 1; q <= qty; q++) {
    best[q] = best[q - 1];
    for (const p of packs) if (p.qty <= q) best[q] = Math.max(best[q], best[q - p.qty] + p.qty * unitPrice - p.price);
  }
  return best[qty] ?? 0;
}
