import "server-only";
import { getSetting } from "./settings";

type OrderInfo = { number: number; customerName: string; phone: string; total: number; district: string; address: string; items: { name: string; quantity: number }[] };

function fill(tpl: string, o: OrderInfo) {
  return tpl.replace(/\{name\}/g, o.customerName).replace(/\{order\}/g, String(o.number)).replace(/\{total\}/g, String(o.total));
}

async function sendSms(url: string, key: string, sender: string, to: string, message: string) {
  const u = url
    .replace("{key}", encodeURIComponent(key))
    .replace("{sender}", encodeURIComponent(sender))
    .replace("{number}", encodeURIComponent("88" + to))
    .replace("{message}", encodeURIComponent(message));
  const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) console.error("SMS failed", r.status);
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
