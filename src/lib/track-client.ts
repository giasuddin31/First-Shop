"use client";
// ব্রাউজার-সাইড ট্র্যাকিং: Facebook Pixel + GA4 + GTM dataLayer + সার্ভারে CAPI
// একই eventId দুই জায়গায় যায়, তাই Facebook ডুপ্লিকেট গোনে না।

type W = typeof window & {
  fbq?: (...a: unknown[]) => void;
  gtag?: (...a: unknown[]) => void;
  dataLayer?: unknown[];
  ttq?: { page: () => void; track: (...a: unknown[]) => void };
};

// TikTok-এর স্ট্যান্ডার্ড ইভেন্টের নাম
const TT_NAME: Partial<Record<EventName, string>> = {
  ViewContent: "ViewContent",
  AddToCart: "AddToCart",
  InitiateCheckout: "InitiateCheckout",
  AddPaymentInfo: "AddPaymentInfo",
  Purchase: "CompletePayment",
};

export type TrackItem = { id: string; name?: string; price: number; quantity: number };
export type EventName = "PageView" | "ViewContent" | "AddToCart" | "InitiateCheckout" | "AddPaymentInfo" | "Purchase";

const GA_NAME: Record<EventName, string> = {
  PageView: "page_view",
  ViewContent: "view_item",
  AddToCart: "add_to_cart",
  InitiateCheckout: "begin_checkout",
  AddPaymentInfo: "add_payment_info",
  Purchase: "purchase",
};

export function newEventId(prefix = "ev") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function cookie(name: string) {
  return document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.split("=")[1];
}

/** visitor id কুকি + Facebook click id (_fbc) সেট করা */
export function ensureVisitorCookies() {
  const year = 60 * 60 * 24 * 365;
  if (!cookie("vid")) document.cookie = `vid=${newEventId("v")}; path=/; max-age=${year}; samesite=lax`;
  const fbclid = new URLSearchParams(location.search).get("fbclid");
  if (fbclid) document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; path=/; max-age=${60 * 60 * 24 * 90}; samesite=lax`;
  // TikTok ক্লিক আইডি — সার্ভার-সাইড ইভেন্টে পাঠানো হয়
  const ttclid = new URLSearchParams(location.search).get("ttclid");
  if (ttclid && /^[\w.-]{1,200}$/.test(ttclid)) document.cookie = `ttclid=${ttclid}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
}

export function track(
  name: EventName,
  opts: { items?: TrackItem[]; value?: number; eventId?: string; orderId?: string; contentName?: string; skipServer?: boolean } = {},
) {
  const w = window as W;
  const eventId = opts.eventId || newEventId(name.toLowerCase());
  const items = opts.items || [];
  const value = opts.value ?? items.reduce((s, i) => s + i.price * i.quantity, 0);

  const fbData =
    name === "PageView"
      ? {}
      : {
          content_ids: items.map((i) => i.id),
          contents: items.map((i) => ({ id: i.id, quantity: i.quantity, item_price: i.price })),
          content_type: "product",
          content_name: opts.contentName,
          num_items: items.reduce((s, i) => s + i.quantity, 0),
          value,
          currency: "BDT",
        };
  try {
    w.fbq?.("track", name, fbData, { eventID: eventId });
  } catch {}

  try {
    if (name === "PageView") w.ttq?.page();
    else if (TT_NAME[name])
      w.ttq?.track(TT_NAME[name], {
        contents: items.map((i) => ({ content_id: i.id, content_name: i.name, quantity: i.quantity, price: i.price })),
        content_type: "product", value, currency: "BDT",
      }, { event_id: eventId });
  } catch {}

  if (name !== "PageView") {
    const ga = {
      currency: "BDT",
      value,
      transaction_id: opts.orderId,
      items: items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.quantity })),
    };
    try {
      w.gtag?.("event", GA_NAME[name], ga);
    } catch {}
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ ecommerce: null });
    w.dataLayer.push({ event: GA_NAME[name], event_id: eventId, ecommerce: ga });
  }

  if (!opts.skipServer) {
    const body = JSON.stringify({ name, eventId, url: location.href, value, items });
    try {
      if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" })))
        fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } });
    } catch {}
  }
}
