// প্রতিটা permission key — রোল তৈরির সময় এগুলো থেকে টিক দিয়ে বেছে নেওয়া যায়
export const PERMISSIONS = {
  "dashboard.view": "ড্যাশবোর্ড ও সেলস রিপোর্ট দেখা",
  "profit.view": "লাভ-ক্ষতি, অ্যাড খরচ ও অন্যান্য খরচ দেখা/লেখা",
  "ads.manage": "অ্যাড অ্যাকাউন্ট কানেক্ট ও ক্যাম্পেইন বাছাই",
  "orders.view": "অর্ডার দেখা",
  "orders.edit": "অর্ডার স্ট্যাটাস/তথ্য বদলানো",
  "orders.delete": "অর্ডার ডিলিট",
  "products.view": "প্রোডাক্ট দেখা",
  "products.edit": "প্রোডাক্ট অ্যাড/এডিট/ডিলিট",
  "categories.edit": "ক্যাটাগরি ম্যানেজ",
  "landing.edit": "ল্যান্ডিং পেজ ম্যানেজ",
  "customers.view": "কাস্টমার ও অ্যাবান্ডনড লিস্ট দেখা",
  "customers.export": "কাস্টমার ডেটা এক্সপোর্ট",
  "customers.points": "কাস্টমারের পয়েন্ট বদলানো ও গিফট দেওয়া",
  "customers.delete": "কাস্টমারের অ্যাকাউন্ট ও তথ্য মুছে ফেলা",
  "blocklist.edit": "ফেক অর্ডার ব্লক (ফোন/IP)",
  "coupons.edit": "কুপন ম্যানেজ",
  "delivery.edit": "ডেলিভারি চার্জ ম্যানেজ",
  "content.edit": "হোম ব্যানার, রিভিউ, পেজ ও ফুটার এডিট",
  "tracking.edit": "পিক্সেল/GA4/GTM ট্র্যাকিং সেটিংস",
  "settings.edit": "সাধারণ সেটিংস",
  "users.manage": "ইউজার ও রোল ম্যানেজ",
  "integrations.manage": "Google Sheets, WooCommerce ইমপোর্ট ও অটোমেশন",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export function can(perms: string[], p: Permission) {
  return perms.includes("*") || perms.includes(p);
}

/** ডাটাবেসে রোলের permissions JSON লিস্ট হিসেবে থাকে — নিরাপদে string[] বানানো */
export function permList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}
