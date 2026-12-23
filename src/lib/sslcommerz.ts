import "server-only";
import crypto from "node:crypto";
import { db } from "./db";
import { getSetting } from "./settings";

/**
 * SSLCommerz অনলাইন পেমেন্ট — এক ইন্টিগ্রেশনে bKash, Nagad, Rocket, upay, কার্ড, নেট ব্যাংকিং।
 * কী/পাসওয়ার্ড শুধু .env থেকে আসে (ডাটাবেসে বা কোডে নয়):
 *   SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD
 *   SSLCOMMERZ_SANDBOX=1 (ডিফল্ট টেস্ট মোড; আসল টাকা নিতে 0 দিন)
 * ডক: https://developer.sslcommerz.com/doc/v4/
 */

export function sslczConfig() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim() || "";
  const password = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim() || "";
  const sandbox = !["0", "false", "no", "live"].includes((process.env.SSLCOMMERZ_SANDBOX || "1").trim().toLowerCase());
  const base = sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
  return { storeId, password, sandbox, base, configured: !!(storeId && password) };
}

/** চেকআউটে "অনলাইন পেমেন্ট" অপশন দেখাবে কি না — .env-এ কী থাকলে আর অ্যাডমিন সেটিংসে চালু থাকলে */
export async function onlinePaymentEnabled() {
  if (!sslczConfig().configured) return false;
  return !!(await getSetting("checkout")).onlinePayment;
}

export function siteUrl(fallbackOrigin?: string) {
  return (process.env.SITE_URL || fallbackOrigin || "").replace(/\/+$/, "");
}

type ValidationResponse = {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string;
  currency?: string;
  bank_tran_id?: string;
  card_type?: string;
  card_brand?: string;
  risk_level?: string;
  risk_title?: string;
};

/**
 * গেটওয়ের ভ্যালিডেশন উত্তর আমাদের অর্ডারের সাথে মেলে কি না — মিললে null, না মিললে কারণ।
 * ব্রাউজার থেকে আসা success কলব্যাক বিশ্বাস করা হয় না; শুধু এই সার্ভার-টু-সার্ভার উত্তর।
 */
export function checkValidation(v: ValidationResponse, order: { paymentTxnId: string | null; total: number }): string | null {
  if (v.status !== "VALID" && v.status !== "VALIDATED") return `status ${v.status || "?"}`;
  if (!order.paymentTxnId || v.tran_id !== order.paymentTxnId) return "tran_id মেলেনি";
  if ((v.currency || "").toUpperCase() !== "BDT") return `currency ${v.currency || "?"}`;
  const amount = Number(v.amount);
  if (!Number.isFinite(amount) || Math.round(amount * 100) < order.total * 100) return `টাকা কম (${v.amount} < ${order.total})`;
  return null;
}

/** অর্ডারের জন্য নতুন পেমেন্ট সেশন খোলে — সফল হলে গেটওয়ের পেজের লিংক দেয় */
export async function startPayment(orderId: string, origin?: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const cfg = sslczConfig();
  if (!cfg.configured) return { ok: false, error: "অনলাইন পেমেন্ট এখনো চালু হয়নি" };
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: { select: { name: true, quantity: true } } } });
  if (!order) return { ok: false, error: "অর্ডার পাওয়া যায়নি" };
  if (order.paymentStatus === "PAID") return { ok: false, error: "এই অর্ডারের পেমেন্ট আগেই হয়ে গেছে" };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false, error: "অর্ডারটি বাতিল হয়েছে" };

  const base = siteUrl(origin);
  // অগ্রিমের অর্ডারে শুধু অগ্রিমটুকু (NA…), নাহলে বাকি পুরো টাকা (NS…)
  const advance = order.paymentMethod !== "SSLCOMMERZ" && order.advanceDue > 0;
  if (advance && order.advancePaid >= order.advanceDue) return { ok: false, error: "এই অর্ডারের পেমেন্ট আগেই হয়ে গেছে" };
  const amount = payAmount(order, advance);
  const tranId = `${advance ? "NA" : "NS"}${order.number}-${crypto.randomBytes(5).toString("hex")}`;
  await db.order.update({
    where: { id: order.id },
    data: {
      ...(advance ? {} : { paymentMethod: "SSLCOMMERZ" }),
      paymentStatus: "PENDING",
      paymentTxnId: tranId,
      logs: { create: { message: `${advance ? "অগ্রিম" : "অনলাইন"} পেমেন্ট শুরু, ৳${amount} (tran_id ${tranId})` } },
    },
  });

  const general = await getSetting("general");
  const host = base.replace(/^https?:\/\//, "").replace(/[:/].*$/, "") || "example.com";
  const cb = `${base}/api/payment/sslcommerz`;
  const productName = order.items.map((i) => `${i.name} x${i.quantity}`).join(", ").slice(0, 250) || `Order #${order.number}`;
  const body = new URLSearchParams({
    store_id: cfg.storeId,
    store_passwd: cfg.password,
    total_amount: amount.toFixed(2),
    currency: "BDT",
    tran_id: tranId,
    success_url: `${cb}/success`,
    fail_url: `${cb}/fail`,
    cancel_url: `${cb}/cancel`,
    ipn_url: `${cb}/ipn`,
    cus_name: order.customerName.slice(0, 50),
    cus_email: general.email || `customer@${host}`,
    cus_add1: order.address.slice(0, 50),
    cus_city: order.district.slice(0, 50),
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_phone: order.phone,
    shipping_method: "NO",
    num_of_item: String(order.items.reduce((s, i) => s + i.quantity, 0) || 1),
    product_name: productName,
    product_category: "general",
    product_profile: "physical-goods",
    value_a: order.publicToken,
  });

  try {
    const r = await fetch(`${cfg.base}/gwprocess/v4/api.php`, { method: "POST", body, signal: AbortSignal.timeout(20000) });
    const j = (await r.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
    if (j.status === "SUCCESS" && j.GatewayPageURL?.startsWith("https://")) return { ok: true, url: j.GatewayPageURL };
    await logPayment(order.id, `পেমেন্ট সেশন খোলা যায়নি: ${j.failedreason || r.status}`);
  } catch (e) {
    await logPayment(order.id, `পেমেন্ট গেটওয়েতে যোগাযোগ হয়নি: ${(e as Error).message}`);
  }
  await db.order.updateMany({ where: { id: order.id, paymentStatus: "PENDING" }, data: { paymentStatus: "FAILED" } });
  return { ok: false, error: "পেমেন্ট পেজ খোলা যায়নি" };
}

async function logPayment(orderId: string, message: string) {
  await db.orderLog.create({ data: { orderId, message: message.slice(0, 500), userName: "SSLCommerz" } });
}

/**
 * success / IPN কলব্যাকে: val_id দিয়ে SSLCommerz-এর সার্ভারে যাচাই করে তবেই অর্ডার "পরিশোধিত"।
 * একই পেমেন্ট দুবার এলে (success + IPN) একবারই কাজ হয়।
 */
export async function confirmPayment(tranId: string, valId: string): Promise<{ token: string | null; paid: boolean }> {
  const cfg = sslczConfig();
  const order = await findOrderForTxn(tranId);
  if (!order) return { token: null, paid: false };
  const advance = tranId.startsWith("NA");
  if (order.paymentStatus === "PAID" || (advance && order.advancePaid >= order.advanceDue)) return { token: order.publicToken, paid: true };
  if (!cfg.configured || !valId) return { token: order.publicToken, paid: false };

  let v: ValidationResponse;
  try {
    const q = new URLSearchParams({ val_id: valId, store_id: cfg.storeId, store_passwd: cfg.password, format: "json" });
    const r = await fetch(`${cfg.base}/validator/api/validationserverAPI.php?${q}`, { signal: AbortSignal.timeout(20000) });
    v = (await r.json()) as ValidationResponse;
  } catch (e) {
    await logPayment(order.id, `পেমেন্ট যাচাই করা যায়নি: ${(e as Error).message}`);
    return { token: order.publicToken, paid: false };
  }

  // কাস্টমার আবার চেষ্টা করলে tran_id বদলায়; আগের চেষ্টার টাকাও এই অর্ডারেরই
  const problem = checkValidation(v, { paymentTxnId: tranId, total: payAmount(order, advance) });
  if (problem) {
    await logPayment(order.id, `পেমেন্ট যাচাইয়ে মেলেনি (${problem}) — val_id ${valId}`);
    return { token: order.publicToken, paid: false };
  }

  const via = [v.card_type, v.card_brand].filter(Boolean).join(" / ").slice(0, 80) || null;
  const risky = v.risk_level === "1";
  const amount = Math.round(Number(v.amount));
  const ref = (v.bank_tran_id || valId).slice(0, 100);
  const n = advance
    ? await db.order.updateMany({
      where: { id: order.id, advancePaid: { lt: order.advanceDue } },
      data: { advancePaid: { increment: amount }, advanceMethod: via ? `অনলাইন — ${via}` : "অনলাইন", advanceTrx: ref, paymentStatus: "UNPAID" },
    })
    : await db.order.updateMany({
    where: { id: order.id, paymentStatus: { not: "PAID" } },
    data: {
      paymentMethod: "SSLCOMMERZ",
      paymentStatus: "PAID",
      paymentTxnId: tranId,
      paymentRef: ref,
      paymentVia: via,
      paidAmount: order.advancePaid + amount,
      advancePaid: order.advancePaid + amount,
      paidAt: new Date(),
      // টাকা আগেই পাওয়া গেছে — কুরিয়ারে ক্যাশ কালেকশন ০ যাবে
      codCollected: true,
    },
  });
  if (n.count) {
    await logPayment(
      order.id,
      `${advance ? "অগ্রিম" : "অনলাইনে"} ৳${amount} পরিশোধিত${via ? ` (${via})` : ""}, ref ${ref}` +
        (risky ? ` — ⚠️ গেটওয়ে বলছে ঝুঁকিপূর্ণ: ${v.risk_title || ""}. পাঠানোর আগে যাচাই করুন` : ""),
    );
  }
  return { token: order.publicToken, paid: true };
}

/** কত টাকা নিতে হবে: অগ্রিম হলে অগ্রিমের বাকি, নাহলে মোট থেকে আগে পাওয়া টাকা বাদ */
function payAmount(o: { total: number; advanceDue: number; advancePaid: number }, advance: boolean) {
  return Math.max(0, (advance ? o.advanceDue : o.total) - o.advancePaid);
}

/** tran_id দেখতে "NS<অর্ডার নম্বর>-<র‍্যান্ডম>" — বর্তমান বা আগের যেকোনো চেষ্টার */
async function findOrderForTxn(tranId: string) {
  if (!tranId || tranId.length > 40) return null;
  const current = await db.order.findUnique({ where: { paymentTxnId: tranId } });
  if (current) return current;
  const m = tranId.match(/^N[SA](\d{1,9})-[0-9a-f]{10}$/);
  return m ? db.order.findUnique({ where: { number: Number(m[1]) } }) : null;
}

/** fail / cancel কলব্যাক — শুধু অপেক্ষমাণ পেমেন্টের স্ট্যাটাস বদলায়, পরিশোধিত অর্ডারে হাত দেয় না */
export async function markPaymentFailed(tranId: string, status: "FAILED" | "CANCELLED"): Promise<string | null> {
  const order = await findOrderForTxn(tranId);
  if (!order) return null;
  const n = await db.order.updateMany({ where: { id: order.id, paymentTxnId: tranId, paymentStatus: "PENDING" }, data: { paymentStatus: status } });
  if (n.count) await logPayment(order.id, status === "CANCELLED" ? "কাস্টমার অনলাইন পেমেন্ট বাতিল করেছেন" : "অনলাইন পেমেন্ট ব্যর্থ হয়েছে");
  return order.publicToken;
}
