import { db } from "./db";

// সাইটের সব সেটিংস — অ্যাডমিন প্যানেল থেকে বদলানো যায়
export const DEFAULT_SETTINGS = {
  general: {
    siteName: "Nitto Songsar",
    tagline: "নিত্য সংসারের বিশ্বস্ত অনলাইন শপ",
    // ইংরেজি সাইটের লেখা (নামের শেষে En) — খালি রাখলে বাংলাটাই দেখায়
    taglineEn: "Your trusted online shop for everyday family needs",
    logo: "/brand/logo.png",
    favicon: "/brand/icon-192.png",
    phone: "01586368113",
    whatsapp: "01586368113",
    email: "",
    addressEn: "",
    address: "House 83/89, Hazi Badsha Mia Road, Mintu Chattar, Matuail, Demra, Dhaka-1362",
    mapEmbedUrl:
      "https://www.google.com/maps?q=Mintu+Chattar,+Matuail,+Demra,+Dhaka-1362&output=embed",
    headerButtonText: "অর্ডার করুন",
    headerButtonTextEn: "Order Now",
    headerButtonLink: "/shop",
    announcement: "সারা বাংলাদেশে ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে টাকা দিন",
    announcementEn: "Cash on delivery all over Bangladesh — pay when you receive your order",
    primaryColor: "#194D34",
    // "অর্ডার করুন" বাটনের রং
    accentColor: "#FF751F",
    // দোকানের পেজের ব্যাকগ্রাউন্ড (হালকা ক্রিম)
    backgroundColor: "#f5f3ea",
  },
  home: {
    // বাম পাশে আইকনসহ ক্যাটাগরি মেনু (হোম, সব প্রোডাক্ট ও ক্যাটাগরি পেজে)
    categorySidebar: true,
    showCategories: true,
    showFeatured: true,
    showTrust: true,
    showReviews: true,
    featuredTitle: "আমাদের প্রোডাক্ট",
    featuredTitleEn: "Our Products",
    trustTitle: "কেন আমাদের থেকে কিনবেন?",
    trustTitleEn: "Why shop with us?",
    trustItems: [
      { title: "ক্যাশ অন ডেলিভারি", text: "পণ্য হাতে পেয়ে, দেখে তারপর টাকা দিন" },
      { title: "দ্রুত ডেলিভারি", text: "ঢাকায় ১-২ দিন, ঢাকার বাইরে ২-৪ দিন" },
      { title: "সহজ রিটার্ন", text: "সমস্যা থাকলে ডেলিভারির সময়েই ফেরত দিন" },
      { title: "অরিজিনাল প্রোডাক্ট", text: "মান যাচাই করে প্যাক করা হয়" },
    ],
    trustItemsEn: [
      { title: "Cash on Delivery", text: "Check the product first, then pay" },
      { title: "Fast Delivery", text: "1-2 days in Dhaka, 2-4 days outside Dhaka" },
      { title: "Easy Returns", text: "Any problem? Return it at the time of delivery" },
      { title: "Original Products", text: "Quality-checked before packing" },
    ],
    // মালিক / CEO-র ছবি ও নাম — হোমপেজে (ফুটারের উপরে বা উপরের দিকে) আর "আমাদের সম্পর্কে" পেজে
    showOwner: true,
    ownerPosition: "bottom", // "bottom" = ফুটারের ঠিক উপরে, "top" = ব্যানারের নিচে
    ownerPhoto: "/brand/owner.webp",
    ownerName: "Gias Uddin",
    ownerTitle: "CEO, Nitto Songsar",
    ownerTitleEn: "",
    ownerMessage: "মানসম্মত পণ্য ন্যায্য দামে আপনার ঘরে পৌঁছে দেওয়াই আমাদের লক্ষ্য। যেকোনো প্রয়োজনে সরাসরি আমাদের সাথে যোগাযোগ করুন।",
    ownerMessageEn: "Our goal is to bring quality products to your home at a fair price. Feel free to contact us directly for anything you need.",
  },
  inventory: {
    lowStock: 5, // এর সমান বা কম হলে "স্টক কম" (প্রোডাক্টে আলাদা সংখ্যা দেওয়া যায়)
  },
  rewards: {
    // পয়েন্ট সিস্টেম: অর্ডার ডেলিভারি হলে প্রোডাক্টের পয়েন্ট কাস্টমারের অ্যাকাউন্টে জমা হয়
    enabled: true,
    threshold: 500, // এত পয়েন্ট হলে গিফট
    giftName: "গিফট বক্স",
    giftNameEn: "Gift Box",
    note: "প্রতিটা প্রোডাক্টে পয়েন্ট আছে। অর্ডার ডেলিভারি হলে পয়েন্ট আপনার অ্যাকাউন্টে জমা হবে। ৫০০ পয়েন্ট হলেই পাবেন একটি গিফট বক্স!",
    noteEn: "Every product earns points. Points are added to your account when your order is delivered. Collect 500 points and get a gift box!",
  },
  footer: {
    about: "আমরা মানসম্মত পণ্য ন্যায্য দামে সারা বাংলাদেশে ক্যাশ অন ডেলিভারিতে পৌঁছে দিই।",
    aboutEn: "We deliver quality products at fair prices all over Bangladesh with cash on delivery.",
    copyright: "© Nitto Songsar. সর্বস্বত্ব সংরক্ষিত।",
    copyrightEn: "© Nitto Songsar. All rights reserved.",
    facebook: "",
    instagram: "",
    youtube: "",
    tiktok: "",
    whatsapp: "01586368113",
    // ফুটারের ঠিক উপরে পেমেন্ট মেথডের আইকন
    paymentTitle: "পেমেন্ট মেথড",
    paymentTitleEn: "We accept",
    payCod: true,
    payBkash: true,
    payNagad: true,
    payRocket: true,
    payUpay: true,
  },
  checkout: {
    title: "অর্ডার করতে নিচের তথ্যগুলো দিন",
    titleEn: "Fill in your details to place the order",
    buttonText: "অর্ডার কনফার্ম করুন",
    buttonTextEn: "Confirm Order",
    note: "পণ্য হাতে পেয়ে টাকা পরিশোধ করুন (ক্যাশ অন ডেলিভারি)",
    noteEn: "Pay when you receive the product (cash on delivery)",
    // অনলাইন পেমেন্ট (SSLCommerz) — .env-এ স্টোর আইডি/পাসওয়ার্ড থাকলেই কাজ করবে
    onlinePayment: true,
    onlineNote: "bKash, Nagad, Rocket, upay বা কার্ড দিয়ে এখনই পেমেন্ট করুন",
    onlineNoteEn: "Pay now with bKash, Nagad, Rocket, upay or card",
    thankYouText: "আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে। আমাদের প্রতিনিধি শীঘ্রই ফোন করে কনফার্ম করবেন।",
    thankYouTextEn: "Your order has been received. Our representative will call you shortly to confirm it.",
    // একই ফোন/IP থেকে ২৪ ঘণ্টায় সর্বোচ্চ কয়টা অর্ডার (০ = সীমা নেই)
    maxOrdersPerPhoneDay: 3,
    maxOrdersPerIpDay: 5,
  },
  tracking: {
    fbPixelId: "",
    fbCapiToken: "",
    fbTestEventCode: "",
    ga4Id: "",
    ga4ApiSecret: "",
    gtmId: "",
    customHead: "",
    customBody: "",
  },
  courier: {
    // Steadfast (portal.packzy.com > API)
    steadfastEnabled: false,
    steadfastApiKey: "",
    steadfastSecretKey: "",
    steadfastWebhookToken: "",
    // Pathao (merchant.pathao.com > Developer API)
    pathaoEnabled: false,
    pathaoSandbox: false,
    pathaoClientId: "",
    pathaoClientSecret: "",
    pathaoUsername: "",
    pathaoPassword: "",
    pathaoStoreId: "",
    pathaoItemWeight: 0.5,
    // কুরিয়ার ফ্রড চেক — অর্ডার পেজে কাস্টমারের ডেলিভারি রেকর্ড দেখায়
    fraudCheckEnabled: false,
  },
  notifications: {
    // SMS/ইমেইল — দরকার হলে পরে চালু করবেন
    smsEnabled: false,
    smsProvider: "custom",
    smsApiUrl: "",
    smsApiKey: "",
    smsSenderId: "",
    smsCustomerTemplate: "প্রিয় {name}, আপনার অর্ডার #{order} গ্রহণ করা হয়েছে। মোট: {total} টাকা। ধন্যবাদ!",
    smsAdminPhone: "",
    emailEnabled: false,
    emailTo: "",
    smtpHost: "",
    smtpPort: 587,
    smtpUser: "",
    smtpPass: "",
  },
};

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const row = await db.setting.findUnique({ where: { key } });
  return { ...DEFAULT_SETTINGS[key], ...((row?.value as object) ?? {}) } as Settings[K];
}

export async function getSettings(...keys: SettingKey[]) {
  const rows = await db.setting.findMany({ where: { key: { in: keys } } });
  const out = {} as Partial<Settings>;
  for (const k of keys) {
    const r = rows.find((x) => x.key === k);
    (out as Record<string, unknown>)[k] = { ...DEFAULT_SETTINGS[k], ...((r?.value as object) ?? {}) };
  }
  return out as Settings;
}

export async function saveSetting<K extends SettingKey>(key: K, value: Partial<Settings[K]>) {
  const current = await getSetting(key);
  const merged = { ...current, ...value };
  await db.setting.upsert({
    where: { key },
    create: { key, value: merged as object },
    update: { value: merged as object },
  });
}
