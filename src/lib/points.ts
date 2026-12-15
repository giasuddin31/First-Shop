import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getSetting } from "./settings";

type Tx = Prisma.TransactionClient;

/**
 * পয়েন্টের নিয়ম
 * - অর্ডার "ডেলিভারড" হলে অর্ডারের পয়েন্ট কাস্টমারের অ্যাকাউন্টে যোগ হয় (একবারই)
 * - পয়েন্ট পাওয়ার পর অর্ডার ক্যান্সেল/রিটার্ন হলে পয়েন্ট কেটে নেওয়া হয়
 * - ব্যালান্স গিফটের সীমা (যেমন ৫০০) ছুঁলেই একটা গিফট তৈরি হয় ও সেই পয়েন্ট খরচ হয়
 */
export async function syncOrderPoints(tx: Tx, orderId: string, userName: string) {
  const o = await tx.order.findUnique({ where: { id: orderId }, select: { id: true, number: true, status: true, points: true, pointsCredited: true, customerId: true } });
  if (!o?.customerId || o.points <= 0) return;
  const cfg = await getSetting("rewards");
  if (!cfg.enabled && !o.pointsCredited) return;

  if (o.status === "DELIVERED" && !o.pointsCredited) {
    await tx.order.update({ where: { id: o.id }, data: { pointsCredited: true, logs: { create: { message: `${o.points} পয়েন্ট কাস্টমারের অ্যাকাউন্টে যোগ হয়েছে`, userName } } } });
    await tx.customer.update({ where: { id: o.customerId }, data: { points: { increment: o.points }, pointsEarned: { increment: o.points } } });
    await tx.pointLog.create({ data: { customerId: o.customerId, orderId: o.id, delta: o.points, reason: `অর্ডার #${o.number} ডেলিভারি` } });
    await grantRewards(tx, o.customerId);
  } else if ((o.status === "CANCELLED" || o.status === "RETURNED") && o.pointsCredited) {
    await tx.order.update({ where: { id: o.id }, data: { pointsCredited: false, logs: { create: { message: `${o.points} পয়েন্ট কেটে নেওয়া হয়েছে`, userName } } } });
    await tx.customer.update({ where: { id: o.customerId }, data: { points: { decrement: o.points }, pointsEarned: { decrement: o.points } } });
    await tx.pointLog.create({ data: { customerId: o.customerId, orderId: o.id, delta: -o.points, reason: `অর্ডার #${o.number} ${o.status === "CANCELLED" ? "ক্যান্সেল" : "রিটার্ন"}` } });
  }
}

/** ব্যালান্স সীমা ছুঁলে গিফট তৈরি (একসাথে বেশি পয়েন্ট হলে একাধিক গিফট) */
export async function grantRewards(tx: Tx, customerId: string) {
  const cfg = await getSetting("rewards");
  const threshold = Math.floor(Number(cfg.threshold));
  if (!cfg.enabled || !(threshold > 0)) return;
  const c = await tx.customer.findUnique({ where: { id: customerId }, select: { points: true } });
  if (!c) return;
  const count = Math.min(Math.floor(c.points / threshold), 20);
  for (let i = 0; i < count; i++) {
    await tx.customerReward.create({ data: { customerId, name: cfg.giftName || "গিফট", points: threshold } });
    await tx.pointLog.create({ data: { customerId, delta: -threshold, reason: `${cfg.giftName || "গিফট"} পেয়েছেন 🎁` } });
  }
  if (count) await tx.customer.update({ where: { id: customerId }, data: { points: { decrement: count * threshold } } });
}
