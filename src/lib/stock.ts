import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export type StockType = "ORDER" | "CANCEL" | "RESTOCK" | "ADJUST" | "EDIT";

export const STOCK_TYPE_LABEL: Record<string, string> = {
  ORDER: "অর্ডারে বিক্রি",
  CANCEL: "ক্যান্সেল/রিটার্নে ফেরত",
  RESTOCK: "নতুন মাল এসেছে",
  ADJUST: "হাতে ঠিক করা",
  EDIT: "প্রোডাক্ট এডিটে বদল",
};

/** কাস্টমার/অ্যাডমিনকে সরাসরি দেখানো যায় এমন ভুল (ডাটাবেসের ভেতরের বার্তা নয়) */
export class UserError extends Error {}

/** স্টক বাড়ানো/কমানো আর একই সাথে হিসাবের খাতায় লেখা */
export async function moveStock(
  tx: Prisma.TransactionClient,
  productId: string,
  delta: number,
  type: StockType,
  opts: { note?: string | null; orderId?: string | null; userName?: string | null; /** স্টক শূন্যের নিচে নামতে দেবে না; কম থাকলে এই নামে ভুল দেখায় */ guard?: string } = {},
) {
  if (!delta) return null;
  if (opts.guard && delta < 0) {
    // একই সময়ে দুজন শেষ পিস কিনলে একজনই পাবে — চেক আর কমানো একই ধাপে
    const r = await tx.product.updateMany({ where: { id: productId, stock: { gte: -delta } }, data: { stock: { increment: delta } } });
    if (!r.count) throw new UserError(`"${opts.guard}" পর্যাপ্ত স্টকে নেই`);
  } else await tx.product.update({ where: { id: productId }, data: { stock: { increment: delta } } });
  const p = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { stock: true } });
  await tx.stockLog.create({
    data: { productId, delta, after: p.stock, type, note: opts.note?.slice(0, 200) || null, orderId: opts.orderId ?? null, userName: opts.userName ?? null },
  });
  return p.stock;
}

/** স্টক সরাসরি একটা সংখ্যায় সেট করা (পার্থক্যটা খাতায় যায়) */
export async function setStock(
  tx: Prisma.TransactionClient,
  productId: string,
  value: number,
  type: StockType,
  opts: { note?: string | null; userName?: string | null } = {},
) {
  const cur = await tx.product.findUnique({ where: { id: productId }, select: { stock: true } });
  if (!cur) return null;
  return moveStock(tx, productId, value - cur.stock, type, opts);
}

/** কালার × সাইজের স্টকের চাবি (কালার/সাইজ না থাকলে খালি) */
export const variantKey = (colorId?: string | null, sizeId?: string | null) => `${colorId || ""}|${sizeId || ""}`;

/**
 * কালার/সাইজ অনুযায়ী স্টক বাড়ানো/কমানো — প্রোডাক্টে "সাইজ/কালার অনুযায়ী স্টক" চালু থাকলে।
 * ভ্যারিয়েন্টের সারি না থাকলে তৈরি হয়; প্রোডাক্টের মোট স্টক আলাদাভাবে moveStock দিয়ে বদলায়।
 */
export async function moveVariantStock(
  tx: Prisma.TransactionClient,
  productId: string,
  colorId: string | null | undefined,
  sizeId: string | null | undefined,
  delta: number,
  guard?: string,
) {
  if (!delta) return null;
  if (guard && delta < 0) {
    const r = await tx.productVariant.updateMany({ where: { productId, colorId: colorId || "", sizeId: sizeId || "", stock: { gte: -delta } }, data: { stock: { increment: delta } } });
    if (!r.count) throw new UserError(`"${guard}" পর্যাপ্ত স্টকে নেই`);
    return null;
  }
  const where = { productId_colorId_sizeId: { productId, colorId: colorId || "", sizeId: sizeId || "" } };
  const v = await tx.productVariant.upsert({
    where,
    create: { productId, colorId: colorId || "", sizeId: sizeId || "", stock: delta },
    update: { stock: { increment: delta } },
    select: { stock: true },
  });
  return v.stock;
}
