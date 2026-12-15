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

/** স্টক বাড়ানো/কমানো আর একই সাথে হিসাবের খাতায় লেখা */
export async function moveStock(
  tx: Prisma.TransactionClient,
  productId: string,
  delta: number,
  type: StockType,
  opts: { note?: string | null; orderId?: string | null; userName?: string | null } = {},
) {
  if (!delta) return null;
  const p = await tx.product.update({ where: { id: productId }, data: { stock: { increment: delta } }, select: { stock: true } });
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
