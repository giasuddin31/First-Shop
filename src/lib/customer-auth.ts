import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";

// কাস্টমারের লগইন: মোবাইল নম্বর + পাসওয়ার্ড (অ্যাডমিন লগইন থেকে আলাদা)
const COOKIE = "customer_session";
const DAYS = 30;
export const CUSTOMER_MAX_FAILED = 5;
export const CUSTOMER_LOCK_MINUTES = 15;

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function customerPasswordProblem(pw: string): string | null {
  if (pw.length < 6) return "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন";
  if (pw.length > 100) return "পাসওয়ার্ড অনেক বড়";
  return null;
}

export async function createCustomerSession(customerId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.customerSession.create({ data: { id: sha(token), customerId, expiresAt } });
  // পুরোনো মেয়াদোত্তীর্ণ সেশন মুছে ফেলা
  await db.customerSession.deleteMany({ where: { customerId, expiresAt: { lt: new Date() } } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: (process.env.SITE_URL || "").startsWith("https://"),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function currentCustomer() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.customerSession.findUnique({ where: { id: sha(token) }, include: { customer: true } });
  if (!s || s.expiresAt < new Date()) return null;
  return s.customer;
}

export async function destroyCustomerSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.customerSession.deleteMany({ where: { id: sha(token) } });
  jar.delete(COOKIE);
}

/** পাসওয়ার্ড বদলালে বাকি সব ডিভাইস থেকে লগআউট */
export async function revokeCustomerSessions(customerId: string) {
  await db.customerSession.deleteMany({ where: { customerId } });
}
