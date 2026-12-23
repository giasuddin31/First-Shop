/** কালার/সাইজ অনুযায়ী কতটা স্টক আছে; বাছাই বাকি থাকলে বাকিগুলোর মধ্যে সবচেয়ে বেশিটা। আলাদা স্টক চালু না থাকলে সীমাহীন */
export function variantsLeft(
  p: { colors: { id: string }[]; sizes: { id: string }[]; variantStock?: Record<string, number> | null },
  colorId: string | null, sizeId: string | null,
) {
  const vs = p.variantStock;
  if (!vs) return Infinity;
  const cs = p.colors.length ? (colorId ? [colorId] : p.colors.map((c) => c.id)) : [""];
  const ss = p.sizes.length ? (sizeId ? [sizeId] : p.sizes.map((s) => s.id)) : [""];
  return Math.max(0, ...cs.flatMap((c) => ss.map((s) => vs[`${c}|${s}`] ?? 0)));
}
