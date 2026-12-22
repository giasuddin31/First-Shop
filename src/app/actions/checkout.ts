"use server";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { offerText, quoteCart, type CartLineInput, type Quote } from "@/lib/pricing";
import { normalizePhone } from "@/lib/format";
import { clientInfo } from "@/lib/request";
import { rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { sendServerEvent, trackingContext } from "@/lib/capi";
import { notifyNewOrder, sendCustomerSms, smsReady } from "@/lib/notify";
import { fraudVerdict } from "@/lib/fraud-rules";
import { issueOtp, verifyOtp } from "@/lib/otp";
import { pushOrderToSheet } from "@/lib/integrations";
import { moveStock, moveVariantStock, UserError, variantKey } from "@/lib/stock";
import { refreshCustomer } from "@/lib/orders";
import { ADVANCE_LABEL, advanceFor, cleanTrx } from "@/lib/advance";
import { advanceAmount } from "@/lib/advance-amount";
import { inStock } from "@/lib/catalog";
import { asLang, localize, translate } from "@/lib/i18n";
import { onlinePaymentEnabled, startPayment } from "@/lib/sslcommerz";

const lineSchema = z.object({
  productId: z.string().max(40),
  colorId: z.string().max(40).nullish(),
  sizeId: z.string().max(40).nullish(),
  quantity: z.number().int().min(1).max(50),
  upsellOf: z.string().max(40).nullish(),
});
const linesSchema = z.array(lineSchema).max(30);

export async function getQuote(lines: CartLineInput[], locationId: string | null, coupon: string | null, lang?: string): Promise<Quote> {
  const parsed = linesSchema.safeParse(lines);
  // কুপন কোড অনুমান করে বের করা ঠেকাতে
  if (coupon && !rateLimit(`quote:${(await clientInfo()).ip}`, 60, 60_000)) coupon = null;
  return quoteCart(parsed.success ? parsed.data : [], locationId, coupon?.slice(0, 40) ?? null, asLang(lang));
}

/** চেকআউট ফর্মে ফোন নম্বর দিলেই অ্যাবান্ডনড লিস্টে সেভ — অর্ডার করলে "recovered" হয়ে যায় */
export async function saveAbandoned(data: {
  name?: string; phone?: string; address?: string; district?: string; lines: CartLineInput[]; total: number; source?: string;
}) {
  const jar = await cookies();
  const vid = jar.get("vid")?.value;
  if (!vid || vid.length > 80) return;
  if (!rateLimit(`abandon:${(await clientInfo()).ip}`, 30, 60_000)) return;
  const phone = normalizePhone(data.phone || "");
  if (!phone) return;
  const lines = linesSchema.safeParse(data.lines);
  if (!lines.success || !lines.data.length) return;
  const products = await db.product.findMany({ where: { id: { in: lines.data.map((l) => l.productId) } }, select: { id: true, name: true } });
  const cart = lines.data.map((l) => ({ ...l, name: products.find((p) => p.id === l.productId)?.name || "?" }));
  const row = {
    name: data.name?.slice(0, 100) || null,
    phone,
    address: data.address?.slice(0, 300) || null,
    district: data.district?.slice(0, 60) || null,
    cart,
    total: Math.max(0, Math.round(Number(data.total) || 0)),
    source: data.source?.slice(0, 100) || null,
    recovered: false,
  };
  await db.abandonedCheckout.upsert({ where: { visitorId: vid }, create: { visitorId: vid, ...row }, update: row });
}

const orderSchema = z.object({
  name: z.string().trim().min(2, "নাম লিখুন").max(100),
  phone: z.string().trim().max(20),
  address: z.string().trim().min(5, "পূর্ণ ঠিকানা লিখুন").max(300),
  locationId: z.string().min(1, "জেলা/এলাকা সিলেক্ট করুন").max(40),
  notes: z.string().trim().max(500).optional(),
  coupon: z.string().trim().max(40).optional(),
  website: z.string().max(0).optional(), // honeypot — বট ধরার জন্য লুকানো ঘর
  lines: linesSchema.min(1, "কার্ট খালি"),
  landingSlug: z.string().max(100).optional(),
  otp: z.string().trim().max(10).optional(), // ফোন যাচাইয়ের কোড (সেটিংসে OTP চালু থাকলে)
  // "COD" = ক্যাশ অন ডেলিভারি, "ONLINE" = SSLCommerz (bKash/Nagad/Rocket/কার্ড)
  payment: z.enum(["COD", "ONLINE"]).optional(),
  // অগ্রিম ডেলিভারি চার্জ (চালু থাকলে): কোন উপায়ে, আর bKash/Nagad হলে TrxID
  advanceMethod: z.enum(["BKASH", "NAGAD", "ONLINE"]).optional(),
  advanceTrx: z.string().trim().max(30).optional(),
});

/** একই সারিতে একসাথে দুই ট্রানজ্যাকশন (ডেডলক, বা নতুন MariaDB-র 1020) — পুরোটা রোলব্যাক হয়, তাই আবার চেষ্টা নিরাপদ */
function isWriteConflict(e: unknown) {
  const x = e as { code?: string; message?: string; cause?: unknown };
  return x.code === "P2034" || /deadlock|write conflict|changed since last read|\b1020\b/i.test(`${x.message ?? ""} ${JSON.stringify(x.cause ?? "")}`);
}

/** payUrl থাকলে কাস্টমারকে পেমেন্ট গেটওয়েতে পাঠাতে হবে */
export type PlaceOrderResult = { ok: true; token: string; payUrl?: string } | { ok: false; error: string; otp?: boolean };

export async function placeOrder(input: z.input<typeof orderSchema>, langInput?: string): Promise<PlaceOrderResult> {
  const lang = asLang(langInput);
  const r = await placeOrderBn(input);
  // অর্ডার বাংলায় সেভ হয়; কাস্টমার ইংরেজিতে থাকলে ভুলের বার্তা ইংরেজিতে
  if (r.ok) return r;
  if (r.otp) return { ok: false, otp: true, error: translate(lang, r.error) };
  if (lang === "bn") return { ok: false, error: r.error.replace(/^@quote/, "") };
  if (r.error.startsWith("@quote")) {
    const q = await quoteCart(input.lines as CartLineInput[], input.locationId ?? null, input.coupon || null, lang);
    return { ok: false, error: q.errors[0] || q.couponError || translate(lang, "তথ্য সঠিক নয়") };
  }
  const m = r.error.match(/^(.*?)(\s01\d{9})?$/);
  return { ok: false, error: translate(lang, m?.[1] ?? r.error) + (m?.[2] ?? "") };
}

async function placeOrderBn(input: z.input<typeof orderSchema>): Promise<PlaceOrderResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "তথ্য সঠিক নয়" };
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!phone) return { ok: false, error: "সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)" };

  const { ip, userAgent } = await clientInfo();
  // বট দিয়ে একসাথে অনেক অর্ডার ঠেকানো: এক IP থেকে ১০ মিনিটে সর্বোচ্চ ৮টা চেষ্টা (OTP-তে একটা অর্ডারে ২-৩টা চেষ্টা লাগে)
  if (!rateLimit(`order:${ip}`, 8, 600_000))
    return { ok: false, error: "খুব বেশি চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।" };
  const { general, checkout, fraud, notifications } = await getSettings("general", "checkout", "fraud", "notifications");
  const blockedMsg = `দুঃখিত, এই মুহূর্তে অর্ডার নেওয়া যাচ্ছে না। অর্ডার করতে কল করুন ${general.phone}`;

  // ফেক অর্ডার ব্লক — ফোন ও IP
  const blocked = await db.blockedEntry.findFirst({
    where: { OR: [{ type: "PHONE", value: phone }, { type: "IP", value: ip }] },
  });
  if (blocked) return { ok: false, error: blockedMsg };

  // একই নম্বর/IP থেকে অতিরিক্ত অর্ডার ঠেকানো
  const since = new Date(Date.now() - 864e5);
  const [byPhone, byIp] = await Promise.all([
    checkout.maxOrdersPerPhoneDay > 0 ? db.order.count({ where: { phone, createdAt: { gte: since } } }) : 0,
    checkout.maxOrdersPerIpDay > 0 ? db.order.count({ where: { ip, createdAt: { gte: since } } }) : 0,
  ]);
  if ((checkout.maxOrdersPerPhoneDay > 0 && byPhone >= checkout.maxOrdersPerPhoneDay) || (checkout.maxOrdersPerIpDay > 0 && byIp >= checkout.maxOrdersPerIpDay))
    return { ok: false, error: `আপনি ইতিমধ্যে অর্ডার করেছেন। নতুন অর্ডারের জন্য কল করুন ${general.phone}` };

  // একই নম্বর থেকে নির্দিষ্ট মিনিটের মধ্যে আবার অর্ডার (ডুপ্লিকেট) আটকানো
  if (Number(fraud.duplicateMinutes) > 0) {
    const dup = await db.order.count({ where: { phone, createdAt: { gte: new Date(Date.now() - Number(fraud.duplicateMinutes) * 60_000) } } });
    if (dup) return { ok: false, error: `আপনি ইতিমধ্যে অর্ডার করেছেন। নতুন অর্ডারের জন্য কল করুন ${general.phone}` };
  }

  const q = await quoteCart(d.lines, d.locationId, d.coupon || null);
  if (q.errors.length) return { ok: false, error: "@quote" + q.errors[0] };
  if (!q.lines.length) return { ok: false, error: "কার্ট খালি" };
  if (!q.location) return { ok: false, error: "জেলা/এলাকা সিলেক্ট করুন" };
  if (d.coupon && q.couponError) return { ok: false, error: "@quote" + q.couponError };

  const online = d.payment === "ONLINE";
  if (online && !(await onlinePaymentEnabled())) return { ok: false, error: "অনলাইন পেমেন্ট এখন বন্ধ আছে, ক্যাশ অন ডেলিভারি সিলেক্ট করুন" };

  const landing = d.landingSlug ? await db.landingPage.findUnique({ where: { slug: d.landingSlug }, select: { id: true, advanceMode: true } }) : null;
  // অগ্রিম ডেলিভারি চার্জ — অনলাইনে পুরো টাকা দিলে আলাদা অগ্রিম লাগে না
  const adv = online ? null : await advanceFor(landing?.advanceMode);
  const advance = adv ? advanceAmount(adv.fixed, q) : 0;
  let advanceTrx: string | null = null;
  if (adv && advance > 0) {
    if (!d.advanceMethod || !adv.methods.some((m) => m.key === d.advanceMethod)) return { ok: false, error: "অগ্রিম ডেলিভারি চার্জ কীভাবে দেবেন সেটা বাছাই করুন" };
    if (d.advanceMethod !== "ONLINE") {
      advanceTrx = cleanTrx(d.advanceTrx);
      if (!advanceTrx) return { ok: false, error: "টাকা পাঠিয়ে সঠিক TrxID লিখুন (SMS-এ আসা ৮-১২ অক্ষরের কোড)" };
      if (await db.order.count({ where: { advanceTrx } })) return { ok: false, error: "এই TrxID দিয়ে আগেই একটি অর্ডার হয়েছে" };
    }
  }

  // কুরিয়ার রেশিও ফ্রড চেক — খুব কম হলে অর্ডার নেওয়া হয় না, কম হলে হোল্ডে যায়
  const verdict = await fraudVerdict(phone, fraud);
  if (verdict?.action === "block") return { ok: false, error: blockedMsg };

  // OTP দিয়ে নম্বর যাচাই (SMS চালু থাকলে)
  if (notifications.otpEnabled && (await smsReady())) {
    const known = notifications.otpSkipKnown && (await db.order.count({ where: { phone, status: "DELIVERED" } })) > 0;
    if (!known) {
      if (!d.otp) {
        const issued = await issueOtp(phone);
        if (!issued.ok) return { ok: false, otp: true, error: issued.error };
        const sent = await sendCustomerSms(phone, notifications.otpTemplate.replace(/\{code\}/g, issued.code));
        if (!sent) return { ok: false, error: `কোড পাঠানো যায়নি। অর্ডার করতে কল করুন ${general.phone}` };
        return { ok: false, otp: true, error: "আপনার মোবাইলে ৪ সংখ্যার কোড পাঠানো হয়েছে, কোডটি লিখুন" };
      }
      const v = await verifyOtp(phone, d.otp);
      if (!v.ok) return { ok: false, otp: true, error: v.error };
    }
  }
  const hold = verdict?.action === "hold";

  const token = crypto.randomBytes(16).toString("base64url");
  const jar = await cookies();
  const vid = jar.get("vid")?.value;

  const create = () => db.$transaction(async (tx) => {
      // স্টক কমানো (স্টক ট্র্যাক করা প্রোডাক্টে)
      const qty = new Map<string, number>();
      const tracked: [string, number, string | undefined][] = [];
      for (const l of q.lines) qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.quantity);
      // কালার × সাইজ অনুযায়ী স্টক রাখা প্রোডাক্টে কোন ভ্যারিয়েন্ট থেকে কত যাবে
      const variantQty = new Map<string, { pid: string; colorId: string | null; sizeId: string | null; label: string; guard: boolean; n: number }>();
      // সবসময় একই ক্রমে — একসাথে আসা অর্ডার যেন একে অন্যকে আটকে না দেয়
      for (const [pid, n] of [...qty].sort(([a], [b]) => a.localeCompare(b))) {
        const p = await tx.product.findUnique({ where: { id: pid }, select: { trackStock: true, allowBackorder: true, stock: true, name: true, variantStock: true } });
        if (!p?.trackStock) continue;
        if (!p.allowBackorder && p.stock < n) throw new UserError(`"${p.name}" পর্যাপ্ত স্টকে নেই`);
        tracked.push([pid, n, p.allowBackorder ? undefined : p.name]);
        if (!p.variantStock) continue;
        for (const l of q.lines.filter((x) => x.productId === pid)) {
          const k = variantKey(l.colorId, l.sizeId) + "|" + pid;
          const cur = variantQty.get(k);
          variantQty.set(k, { pid, colorId: l.colorId, sizeId: l.sizeId, label: [p.name, l.color, l.size].filter(Boolean).join(" — "), guard: !p.allowBackorder, n: (cur?.n ?? 0) + l.quantity });
        }
        if (!p.allowBackorder) {
          for (const v of variantQty.values()) {
            if (v.pid !== pid) continue;
            const row = await tx.productVariant.findUnique({ where: { productId_colorId_sizeId: { productId: pid, colorId: v.colorId || "", sizeId: v.sizeId || "" } }, select: { stock: true } });
            if ((row?.stock ?? 0) < v.n) throw new UserError(`"${v.label}" পর্যাপ্ত স্টকে নেই`);
          }
        }
      }
      // শেষ কুপনটা একসাথে দুজন ব্যবহার করলে একজনই পাবে
      if (q.coupon && !(await tx.$executeRaw`UPDATE \`Coupon\` SET \`usedCount\` = \`usedCount\` + 1 WHERE \`code\` = ${q.coupon.code} AND (\`maxUses\` IS NULL OR \`usedCount\` < \`maxUses\`)`))
        throw new UserError("কুপনটির ব্যবহার সীমা শেষ");

      const customer = await tx.customer.upsert({
        where: { phone },
        create: { phone, name: d.name, address: d.address, district: q.location!.name },
        update: { name: d.name, address: d.address, district: q.location!.name, lastOrderAt: new Date() },
      });

      // কেনা দাম অর্ডারে সেভ থাকে (লাভের রিপোর্টের জন্য) — কাস্টমারের কাছে যায় না
      const costs = new Map((await tx.product.findMany({ where: { id: { in: [...qty.keys()] } }, select: { id: true, costPrice: true } })).map((p) => [p.id, p.costPrice]));
      const o = await tx.order.create({
        data: {
          publicToken: token,
          customerName: d.name,
          phone,
          address: d.address,
          district: q.location!.name,
          zone: q.location!.zone,
          notes: d.notes || null,
          subtotal: q.subtotal,
          discount: q.discount,
          deliveryCharge: q.deliveryCharge,
          total: q.total,
          couponCode: q.coupon?.code ?? null,
          ip,
          userAgent: userAgent.slice(0, 300),
          source: d.landingSlug ? `landing:${d.landingSlug}` : "site",
          landingPageId: landing?.id ?? null,
          customerId: customer.id,
          points: q.points,
          status: hold ? "HOLD" : "PENDING",
          fraudRatio: verdict?.ratio ?? null,
          fraudNote: verdict?.note || null,
          items: { create: q.lines.map((l) => ({ ...l, costPrice: costs.get(l.productId) ?? null })) },
          advanceDue: advance,
          advanceMethod: advance ? ADVANCE_LABEL[d.advanceMethod!] : null,
          advanceTrx,
          paymentMethod: online ? "SSLCOMMERZ" : "COD",
          logs: {
            create: [
              { message: online ? "অর্ডার তৈরি হয়েছে (ওয়েবসাইট থেকে, অনলাইন পেমেন্ট)" : "অর্ডার তৈরি হয়েছে (ওয়েবসাইট থেকে)" },
              ...(advanceTrx ? [{ message: `কাস্টমার ${ADVANCE_LABEL[d.advanceMethod!]}-এ অগ্রিম ৳${advance} পাঠিয়েছেন বলেছেন, TrxID ${advanceTrx} — মিলিয়ে দেখে নিশ্চিত করুন` }] : []),
              ...(hold ? [{ message: `ডেলিভারি রেশিও ${verdict!.ratio}% (${verdict!.note}) — নিজে থেকে হোল্ডে রাখা হয়েছে, কল করে যাচাই করুন` }] : []),
            ],
          },
        },
        include: { items: true },
      });
      for (const [pid, n, guard] of tracked) await moveStock(tx, pid, -n, "ORDER", { orderId: o.id, guard, note: `অর্ডার #${o.number}` });
      for (const v of variantQty.values()) await moveVariantStock(tx, v.pid, v.colorId, v.sizeId, -v.n, v.guard ? v.label : undefined);
      await refreshCustomer(tx, customer.id);
      if (vid) await tx.abandonedCheckout.updateMany({ where: { visitorId: vid }, data: { recovered: true } });
      await tx.abandonedCheckout.updateMany({ where: { phone, recovered: false }, data: { recovered: true } });
      return o;
    });

  let order: Awaited<ReturnType<typeof create>> | undefined;
  for (let i = 0; !order; i++) {
    try {
      order = await create();
    } catch (e) {
      if (e instanceof UserError) return { ok: false, error: "@quote" + e.message };
      // একই সময়ে অনেক অর্ডার এলে ডাটাবেস মাঝে মাঝে একটাকে আবার করতে বলে
      if (i < 3 && isWriteConflict(e)) continue;
      console.error("placeOrder", e);
      return { ok: false, error: "অর্ডার সম্পন্ন করা যায়নি, আবার চেষ্টা করুন" };
    }
  }
  const placed = order;

  const ctx = await trackingContext();
  const url = (process.env.SITE_URL || "") + `/thank-you/${token}`;
  after(async () => {
    await sendServerEvent(
      {
        name: "Purchase",
        eventId: `purchase-${placed.id}`,
        url,
        value: placed.total,
        orderId: String(placed.number),
        contentIds: placed.items.map((i) => i.productId!).filter(Boolean),
        contents: placed.items.map((i) => ({ id: i.productId || i.name, quantity: i.quantity, item_price: i.unitPrice })),
        numItems: placed.items.reduce((s, i) => s + i.quantity, 0),
        user: { phone, name: d.name, district: placed.district },
      },
      ctx,
    );
    await notifyNewOrder(placed);
    await pushOrderToSheet(placed).catch((e) => console.error("Google Sheet", e));
  });

  if (online || (advance > 0 && d.advanceMethod === "ONLINE")) {
    // অর্ডার তৈরি হয়ে গেছে; পেমেন্ট পেজ না খুললে থ্যাংক-ইউ পেজ থেকে আবার চেষ্টা করা যাবে
    const pay = await startPayment(placed.id);
    if (pay.ok) return { ok: true, token, payUrl: pay.url };
  }
  return { ok: true, token };
}

export type Bump = { productId: string; slug: string; name: string; image: string | null; price: number; offer: string; upsellOf: string };

/** অর্ডার বাম্প: কার্টের প্রোডাক্টে অ্যাডমিন যে আপসেল অফার দিয়েছে, তার যেগুলো এখনো নেওয়া হয়নি (কালার/সাইজ বাছাই লাগে না এমন) */
export async function getBumps(productIds: string[], langInput?: string): Promise<Bump[]> {
  const lang = asLang(langInput);
  const ids = z.array(z.string().max(40)).max(30).safeParse(productIds);
  if (!ids.success || !ids.data.length) return [];
  const rows = localize(lang, await db.productUpsell.findMany({
    where: { productId: { in: ids.data }, upsellId: { notIn: ids.data }, upsell: { active: true, colors: { none: {} }, sizes: { none: {} } } },
    orderBy: { sortOrder: "asc" },
    include: { upsell: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } },
  }));
  const seen = new Set<string>();
  return rows
    .filter((r) => inStock(r.upsell) && !seen.has(r.upsellId) && seen.add(r.upsellId))
    .slice(0, 2)
    .map((r) => ({ productId: r.upsellId, slug: r.upsell.slug, name: r.upsell.name, image: r.upsell.images[0]?.url ?? null, price: r.upsell.price, offer: offerText(r.offerType, r.offerValue, lang), upsellOf: r.productId }));
}
