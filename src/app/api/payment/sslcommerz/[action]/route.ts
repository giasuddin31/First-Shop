import { db } from "@/lib/db";
import { clientInfo } from "@/lib/request";
import { rateLimit } from "@/lib/rate-limit";
import { confirmPayment, markPaymentFailed, siteUrl, startPayment } from "@/lib/sslcommerz";

/**
 * SSLCommerz কলব্যাক:
 *   POST /api/payment/sslcommerz/start    — থ্যাংক-ইউ পেজের "অনলাইনে পেমেন্ট করুন" বাটন (ফর্মে t=অর্ডার টোকেন)
 *   POST /api/payment/sslcommerz/success  — কাস্টমার পেমেন্ট শেষে ফিরে আসে (val_id যাচাই করে তবেই পরিশোধিত)
 *   POST /api/payment/sslcommerz/fail | cancel
 *   POST /api/payment/sslcommerz/ipn      — SSLCommerz সার্ভার থেকে সরাসরি (ব্রাউজার বন্ধ হলেও)
 */
type Ctx = { params: Promise<{ action: string }> };

async function form(req: Request) {
  try {
    const f = await req.formData();
    const s = (k: string) => (typeof f.get(k) === "string" ? String(f.get(k)).slice(0, 100) : "");
    return s;
  } catch {
    return () => "";
  }
}

function back(req: Request, token: string | null, pay?: string) {
  const base = siteUrl(new URL(req.url).origin);
  const url = token ? `${base}/thank-you/${encodeURIComponent(token)}${pay ? `?pay=${pay}` : ""}` : `${base}/`;
  return Response.redirect(url, 303);
}

export async function POST(req: Request, { params }: Ctx) {
  const { action } = await params;
  const f = await form(req);

  if (action === "start") {
    const { ip } = await clientInfo();
    const token = f("t");
    if (!rateLimit(`pay:${ip}`, 10, 600_000)) return back(req, token || null, "error");
    const order = token ? await db.order.findUnique({ where: { publicToken: token }, select: { id: true } }) : null;
    if (!order) return back(req, null);
    const r = await startPayment(order.id, new URL(req.url).origin);
    return r.ok ? Response.redirect(r.url, 303) : back(req, token, "error");
  }

  if (action === "success" || action === "ipn") {
    const r = await confirmPayment(f("tran_id"), f("val_id"));
    if (action === "ipn") return Response.json({ received: true, paid: r.paid });
    return back(req, r.token, r.paid ? "paid" : "error");
  }

  if (action === "fail" || action === "cancel") {
    const token = await markPaymentFailed(f("tran_id"), action === "cancel" ? "CANCELLED" : "FAILED");
    return back(req, token, action === "cancel" ? "cancelled" : "failed");
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}
