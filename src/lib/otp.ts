import "server-only";
import crypto from "node:crypto";
import { db } from "./db";

// অর্ডারের আগে ফোন নম্বর যাচাই — ৪ সংখ্যার কোড, ৫ মিনিট মেয়াদ, ৫ বার ভুলে বাতিল
export const OTP_TTL_MS = 5 * 60_000;
const MAX_TRIES = 5;
const hash = (phone: string, code: string) => crypto.createHash("sha256").update(`${phone}:${code}:${process.env.OTP_PEPPER || "otp"}`).digest("hex");

export type OtpIssue = { ok: true; code: string } | { ok: false; error: string };

/** নতুন কোড তৈরি — একই নম্বরে ৬০ সেকেন্ডে একবার, ঘণ্টায় সর্বোচ্চ ৫ বার */
export async function issueOtp(phone: string): Promise<OtpIssue> {
  const recent = await db.otpCode.findMany({ where: { phone, createdAt: { gte: new Date(Date.now() - 3600e3) } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < 60_000) return { ok: false, error: "কোড পাঠানো হয়েছে। ১ মিনিট পর আবার চেষ্টা করুন।" };
  if (recent.length >= 5) return { ok: false, error: "অনেকবার কোড চাওয়া হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।" };
  const code = String(crypto.randomInt(1000, 10000));
  await db.otpCode.create({ data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) } });
  return { ok: true, code };
}

/** কোড মিলিয়ে দেখা — মিললে কোডটি ব্যবহার হয়ে যায় */
export async function verifyOtp(phone: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await db.otpCode.findFirst({ where: { phone, verifiedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!row) return { ok: false, error: "কোডের মেয়াদ শেষ। আবার কোড নিন।" };
  if (row.attempts >= MAX_TRIES) return { ok: false, error: "অনেকবার ভুল কোড দেওয়া হয়েছে। আবার কোড নিন।" };
  const good = crypto.timingSafeEqual(Buffer.from(row.codeHash), Buffer.from(hash(phone, code.replace(/\D/g, "").slice(0, 6))));
  if (!good) {
    await db.otpCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, error: "কোড সঠিক নয়" };
  }
  await db.otpCode.update({ where: { id: row.id }, data: { verifiedAt: new Date() } });
  return { ok: true };
}
