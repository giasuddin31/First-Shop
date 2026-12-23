export function taka(n: number) {
  return "৳" + Math.round(n).toLocaleString("en-IN");
}

/** ইংরেজি সংখ্যা → বাংলা সংখ্যা (যেমন ১২) */
export function bnNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

export function slugify(s: string) {
  const ascii = s
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return ascii || "item-" + Date.now().toString(36);
}

/** বাংলাদেশি মোবাইল নম্বর → 01XXXXXXXXX ফরম্যাট, ভুল হলে null */
export function normalizePhone(raw: string): string | null {
  // বাংলা সংখ্যা ইংরেজিতে
  let p = (raw || "")
    .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
    .replace(/[^\d]/g, "");
  if (p.startsWith("880")) p = p.slice(2);
  else if (p.startsWith("88")) p = p.slice(2);
  if (/^01[3-9]\d{8}$/.test(p)) return p;
  return null;
}

export function dateTime(d: Date | string) {
  return new Date(d).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "পেন্ডিং",
  HOLD: "হোল্ড (যাচাই বাকি)",
  CONFIRMED: "কনফার্ম",
  SHIPPED: "কুরিয়ারে পাঠানো",
  DELIVERED: "ডেলিভারড",
  CANCELLED: "ক্যান্সেল",
  RETURNED: "রিটার্ন",
};

export const STATUS_COLOR: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  HOLD: "bg-orange-200 text-orange-900",
  CONFIRMED: "bg-blue-100 text-blue-800",
  SHIPPED: "bg-indigo-100 text-indigo-800",
  DELIVERED: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-800",
  RETURNED: "bg-gray-200 text-gray-800",
};

/** YouTube/Facebook/সাধারণ ভিডিও লিংক থেকে embed URL */
export function videoEmbed(url?: string | null): { kind: "iframe" | "video"; src: string } | null {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return { kind: "iframe", src: `https://www.youtube.com/embed/${yt[1]}` };
  if (/facebook\.com|fb\.watch/.test(url))
    return { kind: "iframe", src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false` };
  return { kind: "video", src: url };
}

const MANUAL: Record<string, string> = { phone: "ফোন অর্ডার", facebook: "Facebook অর্ডার", whatsapp: "WhatsApp অর্ডার", shop: "দোকান থেকে", other: "হাতে তৈরি" };
/** অর্ডার কোথা থেকে এসেছে (অ্যাডমিনে দেখানোর লেখা) */
export function sourceLabel(source: string | null, landingTitle?: string | null) {
  if (!source || source === "site") return "ওয়েবসাইট";
  if (source.startsWith("landing:")) return `ল্যান্ডিং: ${landingTitle || source.slice(8)}`;
  if (source.startsWith("manual:")) return MANUAL[source.slice(7)] ?? "হাতে তৈরি";
  if (source.startsWith("woo:")) return "WooCommerce";
  return source;
}
