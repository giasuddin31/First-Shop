import { sendServerEvent, type ServerEvent } from "@/lib/capi";
import { rateLimit } from "@/lib/rate-limit";
import { clientInfo } from "@/lib/request";

const ALLOWED = new Set(["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "AddPaymentInfo"]);

// ব্রাউজার থেকে আসা ইভেন্ট → Facebook Conversions API (Purchase অর্ডারের সময় সার্ভার নিজেই পাঠায়)
export async function POST(req: Request) {
  if (!rateLimit(`track:${(await clientInfo()).ip}`, 120, 60_000)) return new Response(null, { status: 429 });
  let b: { name?: string; eventId?: string; url?: string; value?: number; items?: { id: string; price: number; quantity: number }[] };
  try {
    b = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!b.name || !ALLOWED.has(b.name) || typeof b.eventId !== "string" || b.eventId.length > 80)
    return new Response(null, { status: 400 });
  const items = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
  await sendServerEvent({
    name: b.name as ServerEvent["name"],
    eventId: b.eventId,
    url: String(b.url || "").slice(0, 500),
    value: Number(b.value) || undefined,
    contentIds: items.map((i) => String(i.id)),
    contents: items.map((i) => ({ id: String(i.id), quantity: Number(i.quantity) || 1, item_price: Number(i.price) || 0 })),
    numItems: items.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || undefined,
  });
  return new Response(null, { status: 204 });
}
