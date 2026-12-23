import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { normalizePhone } from "./format";
import { refreshCustomer, variantOfItem } from "./orders";
import { moveStock, moveVariantStock, UserError, variantKey } from "./stock";

// অ্যাডমিন থেকে অর্ডার: ফোন/Facebook-এ আসা অর্ডার তৈরি, আর যেকোনো অর্ডারের প্রোডাক্ট/দাম/চার্জ বদল

export const MANUAL_SOURCES = { phone: "ফোন", facebook: "Facebook", whatsapp: "WhatsApp", shop: "দোকান", other: "অন্য" } as const;

export const manualOrderSchema = z.object({
  id: z.string().max(40).optional(), // থাকলে সেই অর্ডার এডিট
  name: z.string().trim().min(2, "কাস্টমারের নাম লিখুন").max(100),
  phone: z.string().trim().max(20),
  address: z.string().trim().min(3, "ঠিকানা লিখুন").max(300),
  locationId: z.string().max(40).nullish(), // এডিটে খালি = আগের জেলাই থাকবে
  deliveryCharge: z.number().int().min(0).max(100_000),
  discount: z.number().int().min(0).max(10_000_000),
  notes: z.string().trim().max(500).optional(),
  source: z.enum(["phone", "facebook", "whatsapp", "shop", "other"]).default("phone"),
  confirmed: z.boolean().default(true),
  abandonedId: z.string().max(40).optional(),
  lines: z.array(z.object({
    itemId: z.string().max(40).nullish(), // আগের লাইন — নাম/কেনা দাম/পয়েন্ট অর্ডারের সময়েরটাই থাকে
    productId: z.string().max(40).nullish(),
    colorId: z.string().max(40).nullish(),
    sizeId: z.string().max(40).nullish(),
    quantity: z.number().int().min(1, "পরিমাণ কমপক্ষে ১").max(1000),
    unitPrice: z.number().int().min(0).max(10_000_000),
    discount: z.number().int().min(0).max(100_000_000).default(0),
  })).min(1, "কমপক্ষে একটা প্রোডাক্ট যোগ করুন").max(50),
});
export type ManualOrderInput = z.input<typeof manualOrderSchema>;

/** এডিট করা যাবে কি না — কুরিয়ারে চলে গেলে আর নয় (কুরিয়ারের কাছে আগের COD থেকে যাবে) */
export function editBlockReason(o: { status: string; consignmentId: string | null }) {
  if (o.consignmentId) return "অর্ডারটি কুরিয়ারে বুক হয়ে গেছে, তাই প্রোডাক্ট বদলানো যাবে না";
  if (!["PENDING", "HOLD", "CONFIRMED"].includes(o.status)) return "শুধু পেন্ডিং, হোল্ড বা কনফার্ম অর্ডারের প্রোডাক্ট বদলানো যায়";
  return null;
}

/** তৈরি/এডিট — সফল হলে অর্ডারের id; ভুল হলে UserError */
export async function saveManualOrder(raw: ManualOrderInput, userName: string): Promise<string> {
  const parsed = manualOrderSchema.safeParse(raw);
  if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message || "তথ্য সঠিক নয়");
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!phone) throw new UserError("সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)");
  const loc = d.locationId ? await db.deliveryLocation.findUnique({ where: { id: d.locationId }, include: { zone: true } }) : null;
  if (!loc && !d.id) throw new UserError("জেলা/এলাকা সিলেক্ট করুন");

  return db.$transaction(async (tx) => {
    const old = d.id ? await tx.order.findUnique({ where: { id: d.id }, include: { items: true } }) : null;
    if (d.id && !old) throw new UserError("অর্ডার পাওয়া যায়নি");
    const blocked = old && editBlockReason(old);
    if (blocked) throw new UserError(blocked);

    const products = new Map((await tx.product.findMany({
      where: { id: { in: [...d.lines.map((l) => l.productId), ...(old?.items ?? []).map((i) => i.productId)].filter((x): x is string => !!x) } },
      include: { colors: true, sizes: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    })).map((p) => [p.id, p]));

    const items = d.lines.map((l) => {
      const prev = l.itemId ? old?.items.find((i) => i.id === l.itemId) : undefined;
      const lineTotal = Math.max(0, l.unitPrice * l.quantity - l.discount);
      const money = { unitPrice: l.unitPrice, quantity: l.quantity, discount: Math.min(l.discount, l.unitPrice * l.quantity), lineTotal };
      const p = l.productId ? products.get(l.productId) : undefined;
      // প্রোডাক্ট মুছে গেছে বা পুরনো লাইনে কালার/সাইজ বদলায়নি — আগের তথ্যই থাকে
      const same = prev && prev.productId === (l.productId ?? null) && (prev.colorId ?? null) === (l.colorId ?? null) && (prev.sizeId ?? null) === (l.sizeId ?? null);
      if (prev && same) {
        return {
          productId: prev.productId, name: prev.name, image: prev.image, color: prev.color, size: prev.size, colorId: prev.colorId, sizeId: prev.sizeId,
          isUpsell: prev.isUpsell, offerNote: prev.offerNote, mrp: prev.mrp, costPrice: prev.costPrice,
          points: Math.round((prev.points / prev.quantity) * l.quantity), ...money,
        };
      }
      if (!p) throw new UserError("একটি প্রোডাক্ট আর পাওয়া যাচ্ছে না");
      const color = p.colors.find((c) => c.id === l.colorId) ?? null;
      const size = p.sizes.find((s) => s.id === l.sizeId) ?? null;
      if (p.colors.length && !color) throw new UserError(`"${p.name}" — কালার সিলেক্ট করুন`);
      if (p.sizes.length && !size) throw new UserError(`"${p.name}" — সাইজ সিলেক্ট করুন`);
      return {
        productId: p.id, name: p.name, image: color?.image || p.images[0]?.url || null, color: color?.name ?? null, size: size?.name ?? null,
        colorId: color?.id ?? null, sizeId: size?.id ?? null, isUpsell: false, offerNote: null,
        mrp: p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice + (size?.priceDiff ?? 0) : null,
        costPrice: p.costPrice, points: Math.max(0, p.points) * l.quantity, ...money,
      };
    });

    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    if (d.discount > subtotal) throw new UserError("ছাড় পণ্যের দামের চেয়ে বেশি হতে পারে না");
    const total = subtotal - d.discount + d.deliveryCharge;
    const customer = await tx.customer.upsert({
      where: { phone },
      create: { phone, name: d.name, address: d.address, district: loc?.name ?? old?.district },
      update: { name: d.name, address: d.address, ...(loc ? { district: loc.name } : {}), ...(old ? {} : { lastOrderAt: new Date() }) },
    });
    const data = {
      customerName: d.name, phone, address: d.address, notes: d.notes || null,
      ...(loc ? { district: loc.name, zone: loc.zone.name } : {}),
      subtotal, discount: d.discount, deliveryCharge: d.deliveryCharge, total,
      points: items.reduce((s, i) => s + i.points, 0), customerId: customer.id,
    };

    let order;
    if (old) {
      const paid = old.advancePaid;
      order = await tx.order.update({
        where: { id: old.id },
        data: {
          ...data,
          items: { deleteMany: {}, create: items },
          // অনলাইনে পুরো পরিশোধের পর দাম বাড়লে বাড়তিটুকু ডেলিভারির সময় নিতে হবে
          ...(old.paymentStatus === "PAID" ? { codCollected: total <= paid } : {}),
          logs: { create: { message: `অর্ডার এডিট: মোট ৳${old.total} → ৳${total}${paid > total ? ` — কাস্টমার ৳${paid - total} ফেরত পাবেন` : ""}`, userName } },
        },
      });
    } else {
      order = await tx.order.create({
        data: {
          ...data, district: loc!.name, zone: loc!.zone.name,
          publicToken: crypto.randomBytes(16).toString("base64url"),
          source: `manual:${d.source}`, status: d.confirmed ? "CONFIRMED" : "PENDING",
          items: { create: items },
          logs: { create: { message: `অর্ডার তৈরি হয়েছে (${MANUAL_SOURCES[d.source]} থেকে, অ্যাডমিন)`, userName } },
        },
      });
    }

    // স্টক: আগের আর এখনকার পার্থক্যটুকুই নড়ে
    const byProduct = new Map<string, number>();
    const byVariant = new Map<string, { pid: string; colorId: string | null; sizeId: string | null; label: string; n: number }>();
    const count = async (list: { productId: string | null; colorId: string | null; sizeId: string | null; color: string | null; size: string | null; name: string; quantity: number }[], sign: number) => {
      for (const i of list) {
        const p = i.productId ? products.get(i.productId) : undefined;
        if (!p?.trackStock) continue;
        byProduct.set(p.id, (byProduct.get(p.id) ?? 0) + sign * i.quantity);
        if (!p.variantStock) continue;
        const v = await variantOfItem(tx, i);
        const k = `${p.id}|${variantKey(v.colorId, v.sizeId)}`;
        const cur = byVariant.get(k);
        byVariant.set(k, { pid: p.id, ...v, label: [i.name, i.color, i.size].filter(Boolean).join(" — "), n: (cur?.n ?? 0) + sign * i.quantity });
      }
    };
    await count(old?.items ?? [], 1);
    await count(items, -1);
    for (const v of byVariant.values()) await moveVariantStock(tx, v.pid, v.colorId, v.sizeId, v.n, products.get(v.pid)!.allowBackorder ? undefined : v.label);
    for (const [pid, n] of [...byProduct].sort(([a], [b]) => a.localeCompare(b))) {
      const p = products.get(pid)!;
      await moveStock(tx, pid, n, n < 0 ? "ORDER" : "CANCEL", { orderId: order.id, userName, note: `অর্ডার #${order.number}${old ? " এডিট" : ""}`, guard: p.allowBackorder ? undefined : p.name });
    }

    await refreshCustomer(tx, customer.id);
    if (old && old.customerId !== customer.id) await refreshCustomer(tx, old.customerId);
    if (!old) await tx.abandonedCheckout.updateMany({ where: { OR: [{ phone }, ...(d.abandonedId ? [{ id: d.abandonedId }] : [])] }, data: { recovered: true } });
    return order.id;
  }, { timeout: 20_000 });
}
