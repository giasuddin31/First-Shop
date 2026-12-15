// দুই ভাষা: বাংলা (মূল) আর ইংরেজি। কাস্টমার হেডারের বোতাম দিয়ে বদলায়, পছন্দ "lang" কুকিতে থাকে।
// লেখাগুলো বাংলাতেই কোডে থাকে; ইংরেজি অনুবাদ en.ts-এ বাংলা লেখাটাকেই key ধরে।
import { EN } from "./en";

export type Lang = "bn" | "en";
export const LANGS: Lang[] = ["bn", "en"];
export const LANG_COOKIE = "lang";

export function asLang(v: unknown): Lang {
  return v === "en" ? "en" : "bn";
}

type Vars = Record<string, string | number>;

// বাংলা অক্ষর দুইভাবে লেখা যায় (যেমন "ড়" এক অক্ষরে বা ড + ়) — তাই NFC করে মেলানো
const DICT = new Map(Object.entries(EN).map(([k, v]) => [k.normalize("NFC"), v]));
/** অভিধানে ইংরেজি থাকলে ফেরত দেয়, না থাকলে undefined */
export function lookupEn(bn: string): string | undefined {
  return DICT.get(bn.normalize("NFC"));
}

function fill(s: string, vars?: Vars) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

/** ইংরেজি সংখ্যা → বাংলা সংখ্যা */
export function bnDigits(n: number | string) {
  return String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

/** অনুবাদ: বাংলা লেখা দিন, ইংরেজিতে থাকলে অনুবাদ ফেরত (না পেলে বাংলাটাই)। {n} এর মতো ঘর vars দিয়ে ভরে, বাংলায় সংখ্যা বাংলা হয়। */
export function translate(lang: Lang, bn: string, vars?: Vars) {
  if (lang === "en") {
    const hit = lookupEn(bn);
    if (hit != null) return fill(hit, vars);
    // সার্ভারের বার্তায় সংখ্যা বসানো থাকলে ("অর্ডার #12 ডেলিভারি") — সংখ্যাকে {n} ধরে খোঁজা
    const nums = bn.match(/\d+/g);
    if (nums?.length === 1) {
      const en = lookupEn(bn.replace(/\d+/, "{n}"));
      if (en != null) return fill(en, { ...vars, n: nums[0] });
    }
    return fill(bn, vars);
  }
  if (!vars) return bn;
  const v: Vars = {};
  for (const [k, x] of Object.entries(vars)) v[k] = typeof x === "number" ? bnDigits(x) : x;
  return fill(bn, v);
}

export type T = ((bn: string, vars?: Vars) => string) & { lang: Lang; n: (x: number | string) => string };

export function makeT(lang: Lang): T {
  const t = ((bn: string, vars?: Vars) => translate(lang, bn, vars)) as T;
  t.lang = lang;
  t.n = (x) => (lang === "bn" ? bnDigits(x) : String(x));
  return t;
}

// ---- ডেটাবেস/সেটিংসের লেখা ----

const UNIT_WORDS: [RegExp, string][] = [
  [/লিটার/g, "L"], [/মিলি/g, "ml"], [/কেজি/g, "kg"], [/গ্রাম/g, "g"], [/পিস/g, "pcs"], [/প্যাকেট/g, "pack"],
  [/বক্স/g, "box"], [/পাতা/g, "sheet"], [/ডজন/g, "dozen"], [/হালি/g, "4 pcs"], [/জোড়া/g, "pair"], [/সেট/g, "set"],
  [/সাইজ/g, "Size"], [/ফ্রি সাইজ/g, "Free size"], [/প্রোটেকশন/g, "protection"], [/কম্বো/g, "combo"], [/ছোট/g, "small"], [/বড়/g, "large"],
];

/** "৫ লিটার" → "5 L", "১টি" → "1 pc" — অ্যাডমিন ইংরেজি না দিলে নিজে থেকে */
export function autoUnitEn(s: string) {
  const hit = lookupEn(s);
  if (hit) return hit;
  let out = s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  out = out.replace(/ফ্রি সাইজ/g, "Free size").replace(/(\d+)\s*টি/g, (_, n) => `${n} ${n === "1" ? "pc" : "pcs"}`);
  for (const [re, en] of UNIT_WORDS) out = out.replace(re, en);
  return out.replace(/(^|\D)1 pcs\b/g, "$11 pc");
}

/** "ঢাকা সিটি (Dhaka City)" → ইংরেজিতে "Dhaka City" */
export function placeName(lang: Lang, s: string) {
  if (lang === "bn") return s;
  const m = s.match(/\(([^()]*[A-Za-z][^()]*)\)\s*$/);
  return m ? m[1].trim() : lookupEn(s) ?? s;
}

/** ডেটাবেসের নাম/লেখা: ইংরেজিতে আলাদা ঘর (xxxEn) থাকলে সেটা, না থাকলে অভিধান, শেষে বাংলাটাই */
export function pick(lang: Lang, bn: string, en?: string | null) {
  if (lang === "bn") return bn;
  return (en && en.trim()) || lookupEn(bn) || bn;
}

const AUTO_UNIT = new Set(["unit"]);
const DICT_FIELDS = new Set(["name", "title", "subtitle", "buttonText", "unit", "offer", "giftName"]);

/**
 * যেকোনো অবজেক্ট (প্রোডাক্ট, ক্যাটাগরি, ব্যানার, পেজ, সেটিংস) ইংরেজিতে বদলায়:
 * `name` এর পাশে `nameEn` থাকলে আর ভরা থাকলে সেটাই `name` হয়। ভেতরের অবজেক্ট/লিস্টেও একই কাজ।
 * ইংরেজি ঘর না থাকলে ছোট নামগুলো (ক্যাটাগরি, কালার, ইউনিট) অভিধান থেকে, না পেলে বাংলাটাই থাকে।
 */
export function localize<X>(lang: Lang, x: X): X {
  if (lang === "bn" || x == null || typeof x !== "object") return x;
  if (x instanceof Date) return x;
  if (Array.isArray(x)) return x.map((v) => localize(lang, v)) as X;
  const src = x as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) out[k] = v && typeof v === "object" ? localize(lang, v) : v;
  for (const [k, v] of Object.entries(src)) {
    if (k.endsWith("En") || typeof v !== "string") continue;
    const en = src[k + "En"];
    if (typeof en === "string" && en.trim()) out[k] = en;
    else if (Array.isArray(en) && en.length) out[k] = en;
    else if (AUTO_UNIT.has(k) && v) out[k] = autoUnitEn(v);
    else if (DICT_FIELDS.has(k) && lookupEn(v)) out[k] = lookupEn(v);
  }
  for (const [k, v] of Object.entries(src)) {
    if (k.endsWith("En") || !Array.isArray(v)) continue;
    const en = src[k + "En"];
    if (Array.isArray(en) && en.length) out[k] = localize(lang, en);
  }
  return out as X;
}
