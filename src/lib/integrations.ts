import "server-only";
import { db } from "./db";
import { getSetting } from "./settings";
import { normalizePhone } from "./format";
import { importProducts, type ImportRow, type ImportResult } from "./product-import";
import type { OrderStatus } from "@/generated/prisma/client";

// ─────────────────────────────────────────────────────────────
// Google Sheets: নতুন অর্ডার Apps Script Web App-এ POST হয়, স্ক্রিপ্ট শিটে নতুন সারি যোগ করে
// ─────────────────────────────────────────────────────────────

/** অ্যাডমিনকে কপি করে দেওয়ার জন্য Apps Script কোড */
export const SHEETS_APPS_SCRIPT = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var o = JSON.parse(e.postData.contents);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Order", "Date", "Name", "Phone", "Address", "District", "Items", "Subtotal", "Delivery", "Discount", "Total", "Status", "Source", "Note"]);
  }
  sheet.appendRow([o.number, o.date, o.name, "'" + o.phone, o.address, o.district, o.items, o.subtotal, o.delivery, o.discount, o.total, o.status, o.source, o.note]);
  return ContentService.createTextOutput("ok");
}`;

type SheetOrder = {
  number: number; createdAt: Date; customerName: string; phone: string; address: string; district: string;
  subtotal: number; deliveryCharge: number; discount: number; total: number; status: string; source: string | null; notes: string | null;
  items: { name: string; quantity: number; color: string | null; size: string | null }[];
};

export async function pushOrderToSheet(o: SheetOrder, force = false) {
  const s = await getSetting("integrations");
  if ((!s.sheetsEnabled && !force) || !/^https:\/\/script\.google(usercontent)?\.com\//.test(s.sheetsWebhookUrl)) return false;
  const r = await fetch(s.sheetsWebhookUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      number: o.number,
      date: new Date(o.createdAt.getTime() + 6 * 3600e3).toISOString().replace("T", " ").slice(0, 16),
      name: o.customerName, phone: o.phone, address: o.address, district: o.district,
      items: o.items.map((i) => `${i.name}${i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join("/")})` : ""} x${i.quantity}`).join(", "),
      subtotal: o.subtotal, delivery: o.deliveryCharge, discount: o.discount, total: o.total, status: o.status, source: o.source || "site", note: o.notes || "",
    }),
    redirect: "follow",
    signal: AbortSignal.timeout(10000),
  });
  return r.ok;
}

// ─────────────────────────────────────────────────────────────
// WooCommerce: REST API (wp-json/wc/v3) থেকে প্রোডাক্ট ও অর্ডার ইমপোর্ট
// WooCommerce > Settings > Advanced > REST API > Add key (Read)
// ─────────────────────────────────────────────────────────────

async function wooGet<T>(path: string, page: number): Promise<T[]> {
  const s = await getSetting("integrations");
  const base = s.wooUrl.replace(/\/+$/, "");
  if (!/^https:\/\//.test(base) || !s.wooKey || !s.wooSecret) throw new Error("WooCommerce সাইটের https লিংক, Consumer Key ও Secret দিন");
  const u = `${base}/wp-json/wc/v3/${path}${path.includes("?") ? "&" : "?"}per_page=50&page=${page}`;
  const r = await fetch(u, {
    headers: { Authorization: "Basic " + Buffer.from(`${s.wooKey}:${s.wooSecret}`).toString("base64"), Accept: "application/json" },
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(j)) throw new Error(`WooCommerce: ${(j as { message?: string } | null)?.message || `HTTP ${r.status}`}`);
  return j as T[];
}

const strip = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

type WooProduct = {
  id: number; name: string; status: string; sku: string; price: string; regular_price: string; sale_price: string;
  short_description: string; description: string; manage_stock: boolean; stock_quantity: number | null;
  categories: { name: string }[]; images: { src: string }[]; attributes: { name: string; options: string[] }[];
};

export function wooToRow(p: WooProduct, row: number): ImportRow | null {
  const price = Math.round(Number(p.price || p.sale_price || p.regular_price) || 0);
  if (!p.name || price <= 0) return null;
  const regular = Math.round(Number(p.regular_price) || 0);
  const attr = (re: RegExp) => p.attributes?.find((a) => re.test(a.name))?.options ?? [];
  return {
    row, name: strip(p.name).slice(0, 190), price, mrp: regular > price ? regular : null, cost: null, unit: null,
    category: p.categories?.[0]?.name ? strip(p.categories[0].name) : null, subcategory: p.categories?.[1]?.name ? strip(p.categories[1].name) : null,
    stock: p.manage_stock ? Math.max(0, Number(p.stock_quantity) || 0) : null, points: null, sku: p.sku || `woo-${p.id}`,
    colors: attr(/colou?r|রং/i).slice(0, 20), sizes: attr(/size|সাইজ/i).slice(0, 20),
    short: strip(p.short_description || "").slice(0, 300) || null, images: (p.images ?? []).map((i) => i.src).filter(Boolean).slice(0, 8),
    active: p.status === "publish",
  };
}

export async function importWooProducts(userName: string): Promise<ImportResult> {
  const rows: ImportRow[] = [];
  for (let page = 1; page <= 40; page++) {
    const list = await wooGet<WooProduct>("products?status=any", page);
    list.forEach((p) => { const r = wooToRow(p, rows.length + 2); if (r) rows.push(r); });
    if (list.length < 50) break;
  }
  return importProducts(db, rows, userName, { downloadImages: true });
}

type WooOrder = {
  id: number; number: string; status: string; date_created_gmt: string; total: string; shipping_total: string; discount_total: string;
  customer_note: string; payment_method: string;
  billing: { first_name: string; last_name: string; phone: string; address_1: string; address_2: string; city: string; state: string };
  shipping: { address_1: string; city: string };
  line_items: { name: string; quantity: number; price: number; total: string; sku: string }[];
};

const WOO_STATUS: Record<string, OrderStatus> = {
  pending: "PENDING", "on-hold": "HOLD", processing: "CONFIRMED", completed: "DELIVERED", cancelled: "CANCELLED", refunded: "RETURNED", failed: "CANCELLED",
};

/** আগের WooCommerce অর্ডার — হিসাব/কাস্টমার লিস্টের জন্য। স্টক বদলায় না, একই অর্ডার দুবার আসে না */
export async function importWooOrders(): Promise<{ created: number; skipped: number }> {
  let created = 0, skipped = 0;
  for (let page = 1; page <= 100; page++) {
    const list = await wooGet<WooOrder>("orders", page);
    for (const w of list) {
      const source = `woo:${w.id}`;
      if (await db.order.findFirst({ where: { source }, select: { id: true } })) { skipped++; continue; }
      const phone = normalizePhone(w.billing?.phone || "") || (w.billing?.phone || "").replace(/\D/g, "").slice(-11) || "00000000000";
      const name = `${w.billing?.first_name || ""} ${w.billing?.last_name || ""}`.trim() || "WooCommerce কাস্টমার";
      const total = Math.round(Number(w.total) || 0);
      const delivery = Math.round(Number(w.shipping_total) || 0);
      const discount = Math.round(Number(w.discount_total) || 0);
      const district = (w.billing?.state || w.billing?.city || w.shipping?.city || "—").slice(0, 100);
      const createdAt = w.date_created_gmt ? new Date(w.date_created_gmt + "Z") : new Date();
      const status = WOO_STATUS[w.status] ?? "PENDING";
      const skus = w.line_items.map((i) => i.sku).filter(Boolean);
      const products = skus.length ? await db.product.findMany({ where: { sku: { in: skus } }, select: { id: true, sku: true, costPrice: true } }) : [];
      await db.$transaction(async (tx) => {
        const customer = await tx.customer.upsert({
          where: { phone },
          create: { phone, name, address: w.billing?.address_1 || null, district, ordersCount: 1, totalSpent: total, firstOrderAt: createdAt, lastOrderAt: createdAt },
          update: { ordersCount: { increment: 1 }, totalSpent: { increment: total } },
        });
        await tx.order.create({
          data: {
            publicToken: `woo-${w.id}-${Math.random().toString(36).slice(2, 10)}`,
            status, customerName: name, phone, address: [w.billing?.address_1, w.billing?.address_2].filter(Boolean).join(", ") || "—",
            district, zone: "WooCommerce", notes: w.customer_note || null,
            subtotal: total - delivery + discount, discount, deliveryCharge: delivery, total,
            paymentMethod: w.payment_method === "cod" ? "COD" : w.payment_method || "COD",
            codCollected: status === "DELIVERED", source, customerId: customer.id, createdAt,
            items: {
              create: w.line_items.map((i) => {
                const p = products.find((x) => x.sku && x.sku === i.sku);
                return { productId: p?.id ?? null, name: i.name.slice(0, 190), unitPrice: Math.round(Number(i.price) || 0), quantity: i.quantity, lineTotal: Math.round(Number(i.total) || 0), costPrice: p?.costPrice ?? null };
              }),
            },
            logs: { create: { message: `WooCommerce থেকে ইমপোর্ট (অর্ডার #${w.number})` } },
          },
        });
      });
      created++;
    }
    if (list.length < 50) break;
  }
  return { created, skipped };
}
