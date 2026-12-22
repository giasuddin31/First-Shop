import "server-only";
import { getSetting } from "./settings";
import { onlinePaymentEnabled } from "./sslcommerz";
import { localize, type Lang } from "./i18n";

// অগ্রিম ডেলিভারি চার্জ (বাকি টাকা ক্যাশ অন ডেলিভারি) — অ্যাডমিন > সেটিংস > চেকআউট, আর ল্যান্ডিং পেজে আলাদা করে চালু/বন্ধ

export type AdvanceMethod = "BKASH" | "NAGAD" | "ONLINE";
export type AdvanceInfo = {
  /** ০ = ডেলিভারি চার্জের সমান, নাহলে এই নির্দিষ্ট টাকা */
  fixed: number;
  note: string;
  methods: { key: AdvanceMethod; number: string | null }[];
};

/** এই পেজে অগ্রিম লাগবে কি না। টাকা নেওয়ার কোনো উপায় সেট করা না থাকলে null (নাহলে কেউ অর্ডারই করতে পারবে না) */
export async function advanceFor(landingMode?: string | null, lang: Lang = "bn"): Promise<AdvanceInfo | null> {
  const c = localize(lang, await getSetting("checkout"));
  const on = landingMode === "ON" || (landingMode !== "OFF" && c.advanceEnabled);
  if (!on) return null;
  const methods: AdvanceInfo["methods"] = [];
  if (c.bkashNumber.trim()) methods.push({ key: "BKASH", number: c.bkashNumber.trim() });
  if (c.nagadNumber.trim()) methods.push({ key: "NAGAD", number: c.nagadNumber.trim() });
  if (await onlinePaymentEnabled()) methods.push({ key: "ONLINE", number: null });
  if (!methods.length) return null;
  return { fixed: Math.max(0, Math.round(Number(c.advanceAmount) || 0)), note: c.advanceNote, methods };
}

export const ADVANCE_LABEL: Record<AdvanceMethod, string> = { BKASH: "bKash", NAGAD: "Nagad", ONLINE: "অনলাইন (SSLCommerz)" };

/** bKash/Nagad-এর TrxID: ৮-১২টা ইংরেজি অক্ষর/সংখ্যা — ভুল হলে null */
export function cleanTrx(raw: string | null | undefined) {
  const s = (raw || "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9]{8,12}$/.test(s) ? s : null;
}
