import "server-only";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { can, permList, type Permission } from "./permissions";
import { clientInfo } from "./request";

const COOKIE = "admin_session";
const SESSION_DAYS = 7;
export const MAX_FAILED = 5; // এতবার ভুল পাসওয়ার্ডে অ্যাকাউন্ট লক
export const LOCK_MINUTES = 15;
export const IP_MAX_FAILED = 15; // এক IP থেকে ১৫ মিনিটে সর্বোচ্চ ভুল চেষ্টা

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

/** শক্তিশালী পাসওয়ার্ড: কমপক্ষে ১০ অক্ষর, বড়/ছোট হাতের অক্ষর ও সংখ্যা */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return "পাসওয়ার্ড কমপক্ষে ১০ অক্ষরের হতে হবে";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw))
    return "পাসওয়ার্ডে বড় হাতের অক্ষর, ছোট হাতের অক্ষর ও সংখ্যা থাকতে হবে";
  return null;
}

export async function createSession(userId: string, verified: boolean) {
  const token = crypto.randomBytes(32).toString("base64url");
  const { ip, userAgent } = await clientInfo();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.session.create({ data: { id: sha(token), userId, verified, ip, userAgent, expiresAt } });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    // https হলে কুকি শুধু https-এ যাবে; ডোমেইন ছাড়া (http://IP) চালালেও লগইন কাজ করবে
    secure: (process.env.SITE_URL || "").startsWith("https://"),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { id: sha(token) },
    include: { user: { include: { role: true } } },
  });
  if (!s || s.expiresAt < new Date() || !s.user.active) return null;
  return s;
}

export async function markSessionVerified() {
  const s = await getSession();
  if (s) await db.session.update({ where: { id: s.id }, data: { verified: true } });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha(token) } });
  jar.delete(COOKIE);
}

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  roleName: string;
  permissions: string[];
  totpEnabled: boolean;
};

export async function currentAdmin(): Promise<AdminUser | null> {
  const s = await getSession();
  if (!s || !s.verified) return null;
  return {
    id: s.user.id,
    name: s.user.name,
    email: s.user.email,
    roleName: s.user.role.name,
    permissions: permList(s.user.role.permissions),
    totpEnabled: s.user.totpEnabled,
  };
}

/** পেজ/অ্যাকশনের শুরুতে কল করুন — লগইন না থাকলে বা পারমিশন না থাকলে ফেরত পাঠায় */
export async function requireAdmin(perm?: Permission): Promise<AdminUser> {
  const u = await currentAdmin();
  if (!u) redirect("/admin/login");
  if (perm && !can(u.permissions, perm)) redirect("/admin?denied=" + perm);
  return u;
}

export async function ipBlockedForLogin(ip: string) {
  const since = new Date(Date.now() - 15 * 60e3);
  const n = await db.loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } });
  return n >= IP_MAX_FAILED;
}
