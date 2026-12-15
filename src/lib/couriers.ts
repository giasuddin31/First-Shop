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

export type CourierName = "Steadfast" | "Pathao";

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

// ───────────── সাধারণ ─────────────
export async function enabledCouriers(): Promise<CourierName[]> {
  const c = await getSetting("courier");
  const out: CourierName[] = [];
  if (c.steadfastEnabled && c.steadfastApiKey) out.push("Steadfast");
  if (c.pathaoEnabled && c.pathaoClientId) out.push("Pathao");
  return out;
}

export function bookParcel(courier: CourierName, o: OrderForCourier) {
  return courier === "Steadfast" ? steadfastBook(o) : pathaoBook(o);
}

export function parcelStatus(courier: CourierName, consignmentId: string) {
  return courier === "Steadfast" ? steadfastStatus(consignmentId) : pathaoStatus(consignmentId);
}

/** কুরিয়ারের স্ট্যাটাস → আমাদের অর্ডার স্ট্যাটাস (না মিললে null = বদলাবে না) */
export function mapCourierStatus(status: string): OrderStatus | null {
  const s = status.toLowerCase().replace(/[\s-]+/g, "_");
  if (s === "delivered" || s === "partial_delivered") return "DELIVERED";
  if (s === "cancelled" || s === "return" || s === "returned" || s.startsWith("cancelled_return") || s === "paid_return") return "RETURNED";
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
