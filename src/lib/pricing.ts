import "server-only";
import { db } from "./db";
import { packSaving, parsePacks } from "./packs";
import { localize, placeName, translate, type Lang } from "./i18n";

// কার্ট থেকে আসা একেকটা লাইন
export type CartLineInput = {
  productId: string;
  colorId?: string | null;
  sizeId?: string | null;
  quantity: number;
  /** আপসেল হলে মূল প্রোডাক্টের id */
  upsellOf?: string | null;
};

export type PricedLine = {
  productId: string;
  name: string;
  image: string | null;
  color: string | null;
  size: string | null;
  colorId: string | null;
  sizeId: string | null;
  unitPrice: number;
  quantity: number;
  discount: number;
  lineTotal: number;
  isUpsell: boolean;
  offerNote: string | null;
  points: number;
  mrp: number | null; // এক পিসের MRP (কাটা দাম), না থাকলে null
};

export type Quote = {
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  total: number;
  location: { id: string; name: string; zone: string } | null;
  coupon: { code: string; note: string } | null;
  couponError: string | null;
  errors: string[];
  /** এই অর্ডারে কাস্টমার কত পয়েন্ট পাবে (ডেলিভারি হলে জমা হয়) */
  points: number;
};

export const OFFER_LABEL: Record<string, string> = {
  NONE: "",
  FREE_DELIVERY: "ফ্রি ডেলিভারি",
  PERCENT: "% ছাড়",
  FIXED: "টাকা ছাড়",
  BUY2GET1: "২টা কিনলে ১টা ফ্রি",
};

export function offerText(type: string, value: number, lang: Lang = "bn") {
  if (type === "PERCENT") return translate(lang, "{n}% ছাড়", { n: value });
  if (type === "FIXED") return translate(lang, "৳{n} ছাড়", { n: value });
  return OFFER_LABEL[type] ? translate(lang, OFFER_LABEL[type]) : "";
}

export async function quoteCart(
  input: CartLineInput[],
  locationId: string | null,
  couponCode: string | null,
  /** কাস্টমারকে দেখানোর ভাষা — অর্ডার সেভের সময় বাংলা (অ্যাডমিন যেন বাংলায় দেখে) */
  lang: Lang = "bn",
): Promise<Quote> {
  const tr = (bn: string, vars?: Record<string, string | number>) => translate(lang, bn, vars);
  const errors: string[] = [];
  const clean = input
    .filter((l) => l && typeof l.productId === "string")
    .map((l) => ({ ...l, quantity: Math.max(1, Math.min(50, Math.floor(Number(l.quantity) || 1))) }))
    .slice(0, 30);

  const ids = [...new Set(clean.flatMap((l) => [l.productId, l.upsellOf].filter(Boolean) as string[]))];
  const products = localize(lang, await db.product.findMany({
    where: { id: { in: ids }, active: true },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      colors: true,
      sizes: true,
      upsells: true,
      variants: true,
    },
  }));
  const byId = new Map(products.map((p) => [p.id, p]));
  const cartProductIds = new Set(clean.filter((l) => !l.upsellOf).map((l) => l.productId));

  let freeDelivery = false;
  const lines: PricedLine[] = [];
  const qtyByProduct = new Map<string, number>();

  for (const l of clean) {
    const p = byId.get(l.productId);
    if (!p) {
      errors.push(tr("একটি প্রোডাক্ট আর পাওয়া যাচ্ছে না, কার্ট থেকে সরানো হয়েছে"));
      continue;
    }
    const color = l.colorId ? p.colors.find((c) => c.id === l.colorId) : null;
    const size = l.sizeId ? p.sizes.find((s) => s.id === l.sizeId) : null;
    if (p.colors.length && !color) errors.push(tr("\"{name}\" — কালার সিলেক্ট করুন", { name: p.name }));
    if (p.sizes.length && !size) errors.push(tr("\"{name}\" — সাইজ সিলেক্ট করুন", { name: p.name }));

    const unitPrice = p.price + (size?.priceDiff ?? 0);
    let discount = 0;
    let offerNote: string | null = null;
    let isUpsell = false;

    if (l.upsellOf && cartProductIds.has(l.upsellOf)) {
      const parent = byId.get(l.upsellOf);
      const rule = parent?.upsells.find((u) => u.upsellId === p.id);
      if (rule) {
        isUpsell = true;
        offerNote = offerText(rule.offerType, rule.offerValue, lang) || null;
        if (rule.offerType === "FREE_DELIVERY") freeDelivery = true;
        if (rule.offerType === "PERCENT")
          discount = Math.round((unitPrice * l.quantity * Math.min(100, rule.offerValue)) / 100);
        if (rule.offerType === "FIXED") discount = Math.min(unitPrice * l.quantity, rule.offerValue);
        if (rule.offerType === "BUY2GET1") discount = Math.floor(l.quantity / 3) * unitPrice;
      }
    }

    qtyByProduct.set(p.id, (qtyByProduct.get(p.id) ?? 0) + l.quantity);
    lines.push({
      productId: p.id,
      name: p.name,
      image: color?.image || p.images[0]?.url || null,
      color: color?.name ?? null,
      size: size?.name ?? null,
      colorId: color?.id ?? null,
      sizeId: size?.id ?? null,
      unitPrice,
      quantity: l.quantity,
      discount,
      lineTotal: unitPrice * l.quantity - discount,
      isUpsell,
      offerNote,
      points: Math.max(0, p.points) * l.quantity,
      mrp: p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice + (size?.priceDiff ?? 0) : null,
    });
  }

  // প্যাক/কম্বো দাম: একই প্রোডাক্টের সব কালার/সাইজ মিলিয়ে পিস গোনা হয় (আপসেলের আলাদা অফার, তাই বাদ)
  for (const pid of cartProductIds) {
    const packs = parsePacks(byId.get(pid)?.packages);
    const own = lines.filter((l) => l.productId === pid && !l.isUpsell);
    const qty = own.reduce((s, l) => s + l.quantity, 0);
    const saving = packs.length ? packSaving(byId.get(pid)!.price, packs, qty) : 0;
    if (saving <= 0) continue;
    let left = saving;
    own.forEach((l, i) => {
      const part = i === own.length - 1 ? left : Math.round((saving * l.quantity) / qty);
      l.discount = Math.min(l.unitPrice * l.quantity, part);
      left -= part;
      l.lineTotal = l.unitPrice * l.quantity - l.discount;
      l.offerNote = tr("প্যাক অফার");
    });
  }

  for (const [pid, q] of qtyByProduct) {
    const p = byId.get(pid)!;
    if (p.trackStock && !p.allowBackorder && p.stock < q) {
      errors.push(p.stock <= 0 ? tr("\"{name}\" স্টকে নেই", { name: p.name }) : tr("\"{name}\" মাত্র {n}টি স্টকে আছে", { name: p.name, n: p.stock }));
    }
  }

  // কালার × সাইজ অনুযায়ী স্টক (চালু থাকলে)
  const qtyByVariant = new Map<string, { p: (typeof products)[number]; line: PricedLine; n: number }>();
  for (const l of lines) {
    const p = byId.get(l.productId)!;
    if (!p.trackStock || !p.variantStock || p.allowBackorder) continue;
    const k = `${l.productId}|${l.colorId || ""}|${l.sizeId || ""}`;
    const cur = qtyByVariant.get(k);
    qtyByVariant.set(k, { p, line: l, n: (cur?.n ?? 0) + l.quantity });
  }
  for (const { p, line, n } of qtyByVariant.values()) {
    const have = p.variants.find((v) => v.colorId === (line.colorId || "") && v.sizeId === (line.sizeId || ""))?.stock ?? 0;
    if (have >= n) continue;
    const name = [p.name, line.color, line.size].filter(Boolean).join(" — ");
    errors.push(have <= 0 ? tr("\"{name}\" স্টকে নেই", { name }) : tr("\"{name}\" মাত্র {n}টি স্টকে আছে", { name, n: have }));
  }

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

  // ডেলিভারি চার্জ
  let location: Quote["location"] = null;
  let deliveryCharge = 0;
  if (locationId) {
    const loc = await db.deliveryLocation.findFirst({
      where: { id: locationId, active: true },
      include: { zone: true },
    });
    if (loc) {
      location = { id: loc.id, name: placeName(lang, loc.name), zone: tr(loc.zone.name) };
      deliveryCharge = loc.zone.charge;
    }
  }

  // কুপন
  let discount = 0;
  let coupon: Quote["coupon"] = null;
  let couponError: string | null = null;
  if (couponCode?.trim()) {
    const c = await db.coupon.findUnique({ where: { code: couponCode.trim().toUpperCase() } });
    const now = new Date();
    if (!c || !c.active) couponError = tr("কুপন কোডটি সঠিক নয়");
    else if ((c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) couponError = tr("কুপনের মেয়াদ নেই");
    else if (c.maxUses != null && c.usedCount >= c.maxUses) couponError = tr("কুপনটির ব্যবহার সীমা শেষ");
    else if (subtotal < c.minOrder) couponError = tr("কমপক্ষে ৳{n} অর্ডারে এই কুপন প্রযোজ্য", { n: c.minOrder });
    else {
      if (c.type === "PERCENT") discount = Math.round((subtotal * Math.min(100, c.value)) / 100);
      if (c.type === "FIXED") discount = Math.min(subtotal, c.value);
      if (c.type === "FREE_DELIVERY") freeDelivery = true;
      coupon = {
        code: c.code,
        note: offerText(c.type, c.value, lang),
      };
    }
  }

  if (freeDelivery) deliveryCharge = 0;
  const total = Math.max(0, subtotal - discount + deliveryCharge);
  return { lines, subtotal, discount, deliveryCharge, total, location, coupon, couponError, errors, points: lines.reduce((s, l) => s + l.points, 0) };
}
