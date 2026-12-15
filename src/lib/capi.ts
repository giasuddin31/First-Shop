import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getSetting } from "./settings";
import { clientInfo } from "./request";

const GRAPH_VERSION = "v26.0";
const sha = (s: string) => crypto.createHash("sha256").update(s.trim().toLowerCase()).digest("hex");

export type ServerEvent = {
  name: "PageView" | "ViewContent" | "AddToCart" | "InitiateCheckout" | "AddPaymentInfo" | "Purchase";
  eventId: string;
  url: string;
  value?: number;
  contentIds?: string[];
  contents?: { id: string; quantity: number; item_price?: number }[];
  numItems?: number;
  orderId?: string;
  user?: { phone?: string; name?: string; district?: string };
};

/**
 * Facebook Conversions API (সার্ভার-সাইড) — ব্রাউজার পিক্সেলের সাথে একই eventId পাঠানো হয়,
 * তাই Facebook দুটোকে একটাই ইভেন্ট হিসেবে গোনে (deduplication)।
 */
export type TrackCtx = { ip: string; userAgent: string; fbp?: string; fbc?: string; vid?: string; ga?: string };

/** রিকোয়েস্ট থেকে IP/ব্রাউজার/কুকি তথ্য — after() এর আগে নিয়ে রাখতে হয় */
export async function trackingContext(): Promise<TrackCtx> {
  const { ip, userAgent } = await clientInfo();
  const jar = await cookies();
  return { ip, userAgent, fbp: jar.get("_fbp")?.value, fbc: jar.get("_fbc")?.value, vid: jar.get("vid")?.value, ga: jar.get("_ga")?.value };
}

export async function sendServerEvent(ev: ServerEvent, ctx?: TrackCtx) {
  const t = await getSetting("tracking");
  const tasks: Promise<unknown>[] = [];
  const c = ctx ?? (await trackingContext());
  const { ip, userAgent } = c;

  if (t.fbPixelId && t.fbCapiToken) {
    const ud: Record<string, unknown> = {
      client_ip_address: ip,
      client_user_agent: userAgent,
      country: [sha("bd")],
    };
    const { fbp, fbc, vid } = c;
    if (fbp) ud.fbp = fbp;
    if (fbc) ud.fbc = fbc;
    if (vid) ud.external_id = [sha(vid)];
    if (ev.user?.phone) ud.ph = [sha("88" + ev.user.phone)];
    if (ev.user?.name) {
      const [fn, ...rest] = ev.user.name.split(/\s+/);
      ud.fn = [sha(fn)];
      if (rest.length) ud.ln = [sha(rest.join(" "))];
    }
    if (ev.user?.district) ud.ct = [sha(ev.user.district.replace(/\s+/g, ""))];

    const body: Record<string, unknown> = {
      data: [
        {
          event_name: ev.name,
          event_time: Math.floor(Date.now() / 1000),
          event_id: ev.eventId,
          event_source_url: ev.url,
          action_source: "website",
          user_data: ud,
          custom_data: {
            currency: "BDT",
            value: ev.value,
            content_ids: ev.contentIds,
            contents: ev.contents,
            content_type: "product",
            num_items: ev.numItems,
            order_id: ev.orderId,
          },
        },
      ],
    };
    if (t.fbTestEventCode) body.test_event_code = t.fbTestEventCode;
    tasks.push(
      fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${t.fbPixelId}/events?access_token=${t.fbCapiToken}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      }).then(async (r) => {
        if (!r.ok) console.error("CAPI error", r.status, await r.text());
      }),
    );
  }

  // GA4 Measurement Protocol — শুধু Purchase সার্ভার থেকে পাঠানো হয়
  if (ev.name === "Purchase" && t.ga4Id && t.ga4ApiSecret) {
    const clientId = c.ga ? c.ga.split(".").slice(-2).join(".") : c.vid || ev.eventId;
    tasks.push(
      fetch(
        `https://www.google-analytics.com/mp/collect?measurement_id=${t.ga4Id}&api_secret=${t.ga4ApiSecret}`,
        {
          method: "POST",
          body: JSON.stringify({
            client_id: clientId,
            events: [
              {
                name: "purchase",
                params: {
                  transaction_id: ev.orderId,
                  currency: "BDT",
                  value: ev.value,
                  items: ev.contents?.map((c) => ({ item_id: c.id, quantity: c.quantity, price: c.item_price })),
                },
              },
            ],
          }),
          signal: AbortSignal.timeout(5000),
        },
      ).catch(() => {}),
    );
  }

  await Promise.allSettled(tasks);
}
