import "server-only";
import { db } from "./db";
import { getSetting } from "./settings";
import type { OrderStatus } from "@/generated/prisma/client";

// ─────────────────────────────────────────────────────────────
// কুরিয়ার API — Steadfast ও Pathao
// অ্যাডমিন > সেটিংস > কুরিয়ার থেকে API কী দিলে চালু হয়
// ─────────────────────────────────────────────────────────────

// টেস্টের জন্য env দিয়ে বদলানো যায়
const STEADFAST = process.env.STEADFAST_BASE_URL || "https://portal.packzy.com/api/v1";
const PATHAO_LIVE = "https://api-hermes.pathao.com";
const PATHAO_SANDBOX = "https://courier-api-sandbox.pathao.com";

export const COURIER_NAMES = ["Steadfast", "Pathao", "RedX", "Paperfly", "eCourier", "CarryBee"] as const;
export type CourierName = (typeof COURIER_NAMES)[number];
export const isCourier = (s: unknown): s is CourierName => COURIER_NAMES.includes(s as CourierName);

type OrderForCourier = {
  id: string; number: number; customerName: string; phone: string; address: string; district: string;
  total: number; codCollected: boolean; notes: string | null;
  items: { name: string; quantity: number; color: string | null; size: string | null }[];
};

export type Booked = { consignmentId: string; trackingCode: string; status: string };

async function json(r: Response) {
  const text = await r.text();
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 300) };
  }
}

const itemText = (o: OrderForCourier) =>
  o.items.map((i) => `${i.name}${i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join("/")})` : ""} x${i.quantity}`).join(", ").slice(0, 250);

// ───────────── Steadfast ─────────────
async function steadfastHeaders() {
  const c = await getSetting("courier");
  if (!c.steadfastEnabled || !c.steadfastApiKey || !c.steadfastSecretKey) throw new Error("Steadfast চালু নেই — সেটিংস > কুরিয়ারে API Key ও Secret Key দিন");
  return { "Api-Key": c.steadfastApiKey, "Secret-Key": c.steadfastSecretKey, "Content-Type": "application/json", Accept: "application/json" };
}

async function steadfastBook(o: OrderForCourier): Promise<Booked> {
  const r = await fetch(`${STEADFAST}/create_order`, {
    method: "POST",
    headers: await steadfastHeaders(),
    body: JSON.stringify({
      invoice: String(o.number),
      recipient_name: o.customerName,
      recipient_phone: o.phone,
      recipient_address: `${o.address}, ${o.district}`.slice(0, 250),
      cod_amount: o.codCollected ? 0 : o.total,
      item_description: itemText(o),
      note: o.notes || "",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await json(r);
  const c = j?.consignment;
  if (!r.ok || !c?.consignment_id) throw new Error(`Steadfast: ${j?.errors ? JSON.stringify(j.errors) : j?.message || r.status}`);
  return { consignmentId: String(c.consignment_id), trackingCode: String(c.tracking_code || ""), status: String(c.status || "in_review") };
}

async function steadfastStatus(consignmentId: string): Promise<string> {
  const r = await fetch(`${STEADFAST}/status_by_cid/${encodeURIComponent(consignmentId)}`, { headers: await steadfastHeaders(), signal: AbortSignal.timeout(15000) });
  const j = await json(r);
  if (!r.ok || !j?.delivery_status) throw new Error(`Steadfast: ${j?.message || r.status}`);
  return String(j.delivery_status);
}

// ───────────── Pathao ─────────────
async function pathaoBase() {
  const c = await getSetting("courier");
  if (!c.pathaoEnabled || !c.pathaoClientId || !c.pathaoClientSecret || !c.pathaoUsername || !c.pathaoPassword)
    throw new Error("Pathao চালু নেই — সেটিংস > কুরিয়ারে Client ID, Secret, ইমেইল ও পাসওয়ার্ড দিন");
  return { c, base: process.env.PATHAO_BASE_URL || (c.pathaoSandbox ? PATHAO_SANDBOX : PATHAO_LIVE) };
}

/** Pathao টোকেন ডাটাবেসে রাখা হয়, মেয়াদ শেষ হলে নতুন নেওয়া হয় */
async function pathaoToken(): Promise<string> {
  const { c, base } = await pathaoBase();
  const key = `pathao_token_${c.pathaoSandbox ? "sandbox" : "live"}`;
  const row = await db.setting.findUnique({ where: { key } });
  const saved = row?.value as { token?: string; expires?: number; user?: string } | undefined;
  if (saved?.token && saved.user === c.pathaoUsername && (saved.expires ?? 0) > Date.now() + 60_000) return saved.token;
  const r = await fetch(`${base}/aladdin/api/v1/issue-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ client_id: c.pathaoClientId, client_secret: c.pathaoClientSecret, username: c.pathaoUsername, password: c.pathaoPassword, grant_type: "password" }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await json(r);
  if (!r.ok || !j?.access_token) throw new Error(`Pathao লগইন ব্যর্থ: ${j?.message || r.status}`);
  const value = { token: j.access_token as string, expires: Date.now() + Number(j.expires_in || 3600) * 1000, user: c.pathaoUsername };
  await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  return value.token;
}

async function pathaoFetch(path: string, init: RequestInit = {}) {
  const { base } = await pathaoBase();
  const r = await fetch(`${base}/aladdin/api/v1/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await pathaoToken()}`, "Content-Type": "application/json", Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  return { r, j: await json(r) };
}

async function pathaoBook(o: OrderForCourier): Promise<Booked> {
  const { c } = await pathaoBase();
  if (!c.pathaoStoreId) throw new Error("Pathao Store ID দিন (সেটিংস > কুরিয়ার)");
  const { r, j } = await pathaoFetch("orders", {
    method: "POST",
    body: JSON.stringify({
      store_id: Number(c.pathaoStoreId),
      merchant_order_id: String(o.number),
      recipient_name: o.customerName,
      recipient_phone: o.phone,
      // শহর/জোন না দিলে Pathao ঠিকানা থেকে নিজে বের করে নেয়
      recipient_address: `${o.address}, ${o.district}`.slice(0, 220),
      delivery_type: 48,
      item_type: 2,
      special_instruction: o.notes || "",
      item_quantity: o.items.reduce((s, i) => s + i.quantity, 0),
      item_weight: Number(c.pathaoItemWeight) || 0.5,
      item_description: itemText(o),
      amount_to_collect: o.codCollected ? 0 : o.total,
    }),
  });
  const d = j?.data;
  if (!r.ok || !d?.consignment_id) throw new Error(`Pathao: ${j?.message || ""} ${j?.errors ? JSON.stringify(j.errors) : r.status}`);
  return { consignmentId: String(d.consignment_id), trackingCode: String(d.consignment_id), status: String(d.order_status || "Pending") };
}

async function pathaoStatus(consignmentId: string): Promise<string> {
  const { r, j } = await pathaoFetch(`orders/${encodeURIComponent(consignmentId)}`);
  const s = j?.data?.order_status;
  if (!r.ok || !s) throw new Error(`Pathao: ${j?.message || r.status}`);
  return String(s);
}

// ───────────── RedX ─────────────
// openapi.redx.com.bd — হেডার API-ACCESS-TOKEN: Bearer <token>; ডেলিভারি এরিয়া আইডি লাগে
async function redxBase() {
  const c = await getSetting("courier");
  if (!c.redxEnabled || !c.redxToken) throw new Error("RedX চালু নেই — সেটিংস > কুরিয়ারে API Token দিন");
  const base = process.env.REDX_BASE_URL || (c.redxSandbox ? "https://sandbox.redx.com.bd/v1.0.0-beta" : "https://openapi.redx.com.bd/v1.0.0-beta");
  const token = c.redxToken.startsWith("Bearer ") ? c.redxToken : `Bearer ${c.redxToken}`;
  return { c, base, headers: { "API-ACCESS-TOKEN": token, "Content-Type": "application/json", Accept: "application/json" } };
}

async function redxArea(district: string): Promise<{ id: number; name: string }> {
  const { c, base, headers } = await redxBase();
  try {
    const r = await fetch(`${base}/areas?district_name=${encodeURIComponent(district)}`, { headers, signal: AbortSignal.timeout(15000) });
    const j = await json(r);
    const a = j?.areas?.[0];
    if (r.ok && a?.id) return { id: Number(a.id), name: String(a.name) };
  } catch {}
  if (c.redxDefaultAreaId) return { id: Number(c.redxDefaultAreaId), name: c.redxDefaultAreaName || district };
  throw new Error(`RedX: "${district}" এর এরিয়া পাওয়া যায়নি — সেটিংসে ডিফল্ট এরিয়া আইডি দিন`);
}

async function redxBook(o: OrderForCourier): Promise<Booked> {
  const { c, base, headers } = await redxBase();
  const area = await redxArea(o.district);
  const cod = o.codCollected ? 0 : o.total;
  const r = await fetch(`${base}/parcel`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      customer_name: o.customerName, customer_phone: o.phone, delivery_area: area.name, delivery_area_id: area.id,
      customer_address: `${o.address}, ${o.district}`.slice(0, 250), merchant_invoice_id: String(o.number),
      cash_collection_amount: String(cod), parcel_weight: 500, instruction: o.notes || "", value: String(o.total),
      ...(c.redxPickupStoreId ? { pickup_store_id: Number(c.redxPickupStoreId) } : {}),
      parcel_details_json: o.items.map((i) => ({ name: i.name.slice(0, 100), category: "general", value: 0 })),
    }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await json(r);
  if (!r.ok || !j?.tracking_id) throw new Error(`RedX: ${j?.message || JSON.stringify(j?.validation_errors || "") || r.status}`);
  return { consignmentId: String(j.tracking_id), trackingCode: String(j.tracking_id), status: "pickup-pending" };
}

async function redxStatus(id: string): Promise<string> {
  const { base, headers } = await redxBase();
  const r = await fetch(`${base}/parcel/info/${encodeURIComponent(id)}`, { headers, signal: AbortSignal.timeout(15000) });
  const j = await json(r);
  const s = j?.parcel?.status;
  if (!r.ok || !s) throw new Error(`RedX: ${j?.message || r.status}`);
  return String(s);
}

// ───────────── Paperfly ─────────────
// Basic auth (ইউজার/পাসওয়ার্ড) + paperflykey হেডার
async function paperflyBase() {
  const c = await getSetting("courier");
  if (!c.paperflyEnabled || !c.paperflyUsername || !c.paperflyPassword || !c.paperflyKey) throw new Error("Paperfly চালু নেই — সেটিংস > কুরিয়ারে ইউজার, পাসওয়ার্ড ও Paperfly Key দিন");
  const base = process.env.PAPERFLY_BASE_URL || (c.paperflySandbox ? "https://sandbox.paperfly-bd.com" : "https://api.paperfly.com.bd");
  return {
    c, base,
    headers: { Authorization: "Basic " + Buffer.from(`${c.paperflyUsername}:${c.paperflyPassword}`).toString("base64"), paperflykey: c.paperflyKey, "Content-Type": "application/json", Accept: "application/json" },
  };
}

async function paperflyBook(o: OrderForCourier): Promise<Booked> {
  const { c, base, headers } = await paperflyBase();
  const r = await fetch(`${base}/OrderPlacement`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      merOrderRef: String(o.number),
      pickMerchantName: c.paperflyPickupName, pickMerchantAddress: c.paperflyPickupAddress, pickMerchantThana: c.paperflyPickupThana,
      pickMerchantDistrict: c.paperflyPickupDistrict, pickupMerchantPhone: c.paperflyPickupPhone,
      productSizeWeight: "standard", productBrief: itemText(o), packagePrice: String(o.codCollected ? 0 : o.total), deliveryOption: "regular",
      custname: o.customerName, custaddress: o.address.slice(0, 250), customerThana: o.district, customerDistrict: o.district, custPhone: o.phone, max_weight: "1",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await json(r);
  const tn = j?.success?.tracking_number ?? j?.tracking_number;
  if (!r.ok || !tn) throw new Error(`Paperfly: ${j?.error?.message || j?.message || r.status}`);
  return { consignmentId: String(tn), trackingCode: String(tn), status: "Order placed" };
}

async function paperflyStatus(id: string): Promise<string> {
  const { base, headers } = await paperflyBase();
  const r = await fetch(`${base}/API-Order-Tracking`, { method: "POST", headers, body: JSON.stringify({ ReferenceNumber: id }), signal: AbortSignal.timeout(15000) });
  const j = await json(r);
  const t = j?.success?.trackingStatus?.[0] ?? j?.success?.trackingStatus ?? null;
  // Paperfly প্রতিটা ধাপের সময় দেয় — শেষ যে ধাপে সময় আছে সেটাই স্ট্যাটাস
  const steps = ["Delivered", "Returned", "Cancelled", "In Transit", "Picked", "Order placed"];
  const hit = t && typeof t === "object" ? steps.find((k) => (t as Record<string, unknown>)[k] || (t as Record<string, unknown>)[k.replace(/\s/g, "")]) : null;
  if (!r.ok || !hit) throw new Error(`Paperfly: ${j?.error?.message || j?.message || r.status}`);
  return hit;
}

// ───────────── eCourier ─────────────
// হেডার API-KEY, API-SECRET, USER-ID
async function ecourierBase() {
  const c = await getSetting("courier");
  if (!c.ecourierEnabled || !c.ecourierApiKey || !c.ecourierApiSecret || !c.ecourierUserId) throw new Error("eCourier চালু নেই — সেটিংস > কুরিয়ারে API Key, Secret ও User ID দিন");
  const base = process.env.ECOURIER_BASE_URL || (c.ecourierSandbox ? "https://staging.ecourier.com.bd/api" : "https://backoffice.ecourier.com.bd/api");
  return { c, base, headers: { "API-KEY": c.ecourierApiKey, "API-SECRET": c.ecourierApiSecret, "USER-ID": c.ecourierUserId, "Content-Type": "application/json", Accept: "application/json" } };
}

async function ecourierBook(o: OrderForCourier): Promise<Booked> {
  const { c, base, headers } = await ecourierBase();
  if (!c.ecourierPackageCode) throw new Error("eCourier Package Code দিন (সেটিংস > কুরিয়ার)");
  const r = await fetch(`${base}/order-place`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      recipient_name: o.customerName, recipient_mobile: o.phone, recipient_city: o.district.slice(0, 40), recipient_area: o.district.slice(0, 40),
      recipient_thana: o.district.slice(0, 40), recipient_address: o.address.slice(0, 250), recipient_zip: "1000", package_code: c.ecourierPackageCode,
      product_price: o.codCollected ? 0 : o.total, payment_method: "COD", product_id: String(o.number), parcel_detail: itemText(o),
      number_of_item: o.items.reduce((s, i) => s + i.quantity, 0), actual_product_price: o.total, comments: o.notes || "",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await json(r);
  const id = j?.ID ?? j?.id ?? j?.tracking;
  if (!r.ok || !id || j?.success === false) throw new Error(`eCourier: ${j?.message || JSON.stringify(j?.errors || "") || r.status}`);
  return { consignmentId: String(id), trackingCode: String(id), status: "Initiated" };
}

async function ecourierStatus(id: string): Promise<string> {
  const { base, headers } = await ecourierBase();
  const r = await fetch(`${base}/track`, { method: "POST", headers, body: JSON.stringify({ ecr: id }), signal: AbortSignal.timeout(15000) });
  const j = await json(r);
  const rec = Array.isArray(j?.query_data) ? j.query_data[0] : null;
  const hist = rec?.status;
  const last = Array.isArray(hist) ? hist[hist.length - 1]?.status : hist;
  if (!r.ok || !last) throw new Error(`eCourier: ${j?.message || r.status}`);
  return String(last);
}

// ───────────── CarryBee ─────────────
// CarryBee-এর পাবলিক API ডকুমেন্টেশন পাওয়া যায়নি — কী সেভ রাখা যায়, বুকিং আপাতত CSV দিয়ে
async function carrybeeBook(): Promise<Booked> {
  throw new Error("CarryBee-এর API এখনো যুক্ত হয়নি — CarryBee থেকে API ডকুমেন্ট পেলে যোগ করা যাবে। আপাতত অর্ডার লিস্টের CSV দিয়ে বাল্ক আপলোড করুন।");
}

// ───────────── সাধারণ ─────────────
export async function enabledCouriers(): Promise<CourierName[]> {
  const c = await getSetting("courier");
  const out: CourierName[] = [];
  if (c.steadfastEnabled && c.steadfastApiKey) out.push("Steadfast");
  if (c.pathaoEnabled && c.pathaoClientId) out.push("Pathao");
  if (c.redxEnabled && c.redxToken) out.push("RedX");
  if (c.paperflyEnabled && c.paperflyKey) out.push("Paperfly");
  if (c.ecourierEnabled && c.ecourierApiKey) out.push("eCourier");
  if (c.carrybeeEnabled && c.carrybeeClientId) out.push("CarryBee");
  return out;
}

export function bookParcel(courier: CourierName, o: OrderForCourier): Promise<Booked> {
  switch (courier) {
    case "Steadfast": return steadfastBook(o);
    case "Pathao": return pathaoBook(o);
    case "RedX": return redxBook(o);
    case "Paperfly": return paperflyBook(o);
    case "eCourier": return ecourierBook(o);
    case "CarryBee": return carrybeeBook();
  }
}

export function parcelStatus(courier: CourierName, consignmentId: string): Promise<string> {
  switch (courier) {
    case "Steadfast": return steadfastStatus(consignmentId);
    case "Pathao": return pathaoStatus(consignmentId);
    case "RedX": return redxStatus(consignmentId);
    case "Paperfly": return paperflyStatus(consignmentId);
    case "eCourier": return ecourierStatus(consignmentId);
    case "CarryBee": return Promise.reject(new Error("CarryBee স্ট্যাটাস API যুক্ত হয়নি"));
  }
}

/** কুরিয়ারের স্ট্যাটাস → আমাদের অর্ডার স্ট্যাটাস (না মিললে null = বদলাবে না) */
export function mapCourierStatus(status: string): OrderStatus | null {
  const s = status.toLowerCase().replace(/[\s-]+/g, "_");
  if (s === "delivered" || s === "partial_delivered" || s === "delivery_completed") return "DELIVERED";
  if (s === "cancelled" || s === "return" || s === "returned" || s.startsWith("cancelled_return") || s === "paid_return" || s === "agent_returning" || s === "returned_to_merchant" || s === "returned_to_seller") return "RETURNED";
  return null;
}

// ───────────── ফ্রড চেক ─────────────
export type FraudResult = {
  provider: string;
  deliveryRatio?: number | null;
  cancellationRatio?: number | null;
  returnRatio?: number | null;
  volume?: string | null;
  delivered?: number | null;
  total?: number | null;
  reports?: number | null;
  level?: string | null;
  error?: string;
  checkedAt: string;
};

const CACHE_DAYS = 7;

async function cached(phone: string, provider: string, fn: () => Promise<Omit<FraudResult, "checkedAt" | "provider">>, force: boolean): Promise<FraudResult> {
  if (!force) {
    const hit = await db.fraudCheck.findFirst({ where: { phone, provider, createdAt: { gte: new Date(Date.now() - CACHE_DAYS * 864e5) } }, orderBy: { createdAt: "desc" } });
    if (hit) return { ...(hit.data as object), provider, checkedAt: hit.createdAt.toISOString() } as FraudResult;
  }
  try {
    const data = await fn();
    await db.fraudCheck.create({ data: { phone, provider, data } });
    return { ...data, provider, checkedAt: new Date().toISOString() };
  } catch (e) {
    const err = e as Error;
    const msg = err.name === "TimeoutError" || err.message === "fetch failed" ? "কুরিয়ারের সার্ভারে যোগাযোগ করা যায়নি, পরে আবার চেক করুন" : err.message;
    return { provider, error: msg, checkedAt: new Date().toISOString() };
  }
}

/** কাস্টমারের আগের ডেলিভারি রেকর্ড (কুরিয়ারগুলোর ডাটাবেস থেকে) — ৭ দিন ক্যাশ থাকে */
export async function fraudCheck(phone: string, force = false): Promise<FraudResult[]> {
  const c = await getSetting("courier");
  const out: FraudResult[] = [];
  if (c.steadfastEnabled && c.steadfastApiKey) {
    out.push(await cached(phone, "Steadfast", async () => {
      const r = await fetch(`${STEADFAST}/fraud_check/score/${encodeURIComponent(phone)}`, { headers: await steadfastHeaders(), signal: AbortSignal.timeout(15000) });
      const j = await json(r);
      if (!r.ok || j?.error) throw new Error(j?.error || j?.message || `HTTP ${r.status}`);
      return {
        deliveryRatio: j.delivery_ratio ?? null, cancellationRatio: j.cancellation_ratio ?? null, returnRatio: j.return_ratio ?? null,
        volume: j.volume_range ? `${j.volume_band ?? ""} (${j.volume_range})` : j.volume_band ?? null,
        delivered: j.delivered_count ?? null, reports: j.total_reports ?? null, level: j.level ?? null,
      };
    }, force));
  }
  if (c.pathaoEnabled && c.pathaoClientId) {
    out.push(await cached(phone, "Pathao", async () => {
      const { r, j } = await pathaoFetch("user/success", { method: "POST", body: JSON.stringify({ phone }) });
      if (!r.ok) throw new Error(j?.message || `HTTP ${r.status}`);
      const d = j?.data?.customer ?? j?.data ?? {};
      const total = Number(d.total_delivery ?? d.total ?? NaN);
      const ok = Number(d.successful_delivery ?? d.success ?? NaN);
      return {
        total: Number.isFinite(total) ? total : null,
        delivered: Number.isFinite(ok) ? ok : null,
        deliveryRatio: Number.isFinite(total) && total > 0 && Number.isFinite(ok) ? Math.round((ok / total) * 100) : null,
        level: d.customer_rating ?? null,
      };
    }, force));
  }
  return out;
}
