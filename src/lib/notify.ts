import "server-only";
import { getSetting } from "./settings";

type OrderInfo = { number: number; customerName: string; phone: string; total: number; district: string; address: string; items: { name: string; quantity: number }[] };
type StatusInfo = { number: number; customerName: string; phone: string; total: number; courierName?: string | null; trackingCode?: string | null };

function fill(tpl: string, o: StatusInfo) {
  return tpl
    .replace(/\{name\}/g, o.customerName).replace(/\{order\}/g, String(o.number)).replace(/\{total\}/g, String(o.total))
    .replace(/\{courier\}/g, o.courierName || "").replace(/\{tracking\}/g, o.trackingCode || "");
}

/** SMS চালু আর API লিংক দেওয়া আছে কিনা */
export async function smsReady() {
  const n = await getSetting("notifications");
  return !!(n.smsEnabled && n.smsApiUrl);
}

/** কাস্টমারকে একটা SMS — সফল হলে true */
export async function sendCustomerSms(to: string, message: string): Promise<boolean> {
  const n = await getSetting("notifications");
  if (!n.smsApiUrl) return false;
  try {
    return await sendSms(n.smsApiUrl, n.smsApiKey, n.smsSenderId, to, message);
  } catch (e) {
    console.error("SMS error", e);
    return false;
  }
}

/** স্ট্যাটাস বদলালে (কনফার্ম / কুরিয়ারে / ডেলিভারড) কাস্টমারকে SMS — সেটিংসে চালু থাকলে */
export async function notifyStatus(o: StatusInfo, status: string) {
  const n = await getSetting("notifications");
  if (!n.smsEnabled || !n.smsApiUrl) return;
  const tpl =
    status === "CONFIRMED" && n.smsOnConfirm ? n.smsConfirmTemplate
    : status === "SHIPPED" && n.smsOnShipped ? n.smsShippedTemplate
    : status === "DELIVERED" && n.smsOnDelivered ? n.smsDeliveredTemplate
    : "";
  if (tpl) await sendCustomerSms(o.phone, fill(tpl, o));
}

async function sendSms(url: string, key: string, sender: string, to: string, message: string) {
  const u = url
    .replace("{key}", encodeURIComponent(key))
    .replace("{sender}", encodeURIComponent(sender))
    .replace("{number}", encodeURIComponent("88" + to))
    .replace("{message}", encodeURIComponent(message));
  const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) console.error("SMS failed", r.status);
  return r.ok;
}

/** অর্ডার কনফার্মেশন SMS/ইমেইল — সেটিংসে চালু থাকলেই যাবে (ডিফল্ট বন্ধ) */
export async function notifyNewOrder(o: OrderInfo) {
  const n = await getSetting("notifications");
  try {
    if (n.smsEnabled && n.smsApiUrl) {
      await sendSms(n.smsApiUrl, n.smsApiKey, n.smsSenderId, o.phone, fill(n.smsCustomerTemplate, o));
      if (n.smsAdminPhone) await sendSms(n.smsApiUrl, n.smsApiKey, n.smsSenderId, n.smsAdminPhone, `নতুন অর্ডার #${o.number} — ${o.customerName}, ${o.phone}, ৳${o.total}`);
    }
  } catch (e) {
    console.error("SMS error", e);
  }
  try {
    if (n.emailEnabled && n.emailTo && n.smtpHost) {
      const nodemailer = await import("nodemailer");
      const tr = nodemailer.createTransport({ host: n.smtpHost, port: Number(n.smtpPort) || 587, secure: Number(n.smtpPort) === 465, auth: { user: n.smtpUser, pass: n.smtpPass } });
      await tr.sendMail({
        from: n.smtpUser,
        to: n.emailTo,
        subject: `নতুন অর্ডার #${o.number} — ৳${o.total}`,
        text: `${o.customerName}\n${o.phone}\n${o.address}, ${o.district}\n\n${o.items.map((i) => `${i.name} × ${i.quantity}`).join("\n")}\n\nমোট: ৳${o.total}`,
      });
    }
  } catch (e) {
    console.error("Email error", e);
  }
}
