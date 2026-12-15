"use server";
import { redirect } from "next/navigation";
import { verify } from "otplib";
import { db } from "@/lib/db";
import { clientInfo } from "@/lib/request";
import {
  createSession, destroySession, getSession, ipBlockedForLogin, markSessionVerified, verifyPassword,
  LOCK_MINUTES, MAX_FAILED,
} from "@/lib/auth";

export type LoginState = { error?: string; needCode?: boolean } | undefined;

export async function loginAction(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") || "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") || "").slice(0, 200);
  const { ip } = await clientInfo();
  if (await ipBlockedForLogin(ip)) return { error: "অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।" };

  const user = await db.user.findUnique({ where: { email } });
  const fail = async (msg = "ইমেইল বা পাসওয়ার্ড ভুল") => {
    await db.loginAttempt.create({ data: { ip, email, success: false } });
    return { error: msg };
  };
  if (!user || !user.active) return fail();
  if (user.lockedUntil && user.lockedUntil > new Date())
    return { error: `অ্যাকাউন্ট সাময়িকভাবে লক। ${LOCK_MINUTES} মিনিট পর চেষ্টা করুন।` };

  if (!(await verifyPassword(password, user.passwordHash))) {
    const n = user.failedAttempts + 1;
    await db.user.update({
      where: { id: user.id },
      data: { failedAttempts: n >= MAX_FAILED ? 0 : n, lockedUntil: n >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60e3) : null },
    });
    return fail(n >= MAX_FAILED ? `${MAX_FAILED} বার ভুল পাসওয়ার্ড — অ্যাকাউন্ট ${LOCK_MINUTES} মিনিটের জন্য লক করা হলো` : undefined);
  }

  await db.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await db.loginAttempt.create({ data: { ip, email, success: true } });
  await createSession(user.id, !user.totpEnabled);
  if (user.totpEnabled) return { needCode: true };
  redirect("/admin");
}

export async function verifyCodeAction(_: LoginState, form: FormData): Promise<LoginState> {
  const s = await getSession();
  if (!s) return { error: "আবার লগইন করুন" };
  const code = String(form.get("code") || "").replace(/\s/g, "");
  const { ip } = await clientInfo();
  if (await ipBlockedForLogin(ip)) return { error: "অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।", needCode: true };
  const ok = s.user.totpSecret && (await verify({ secret: s.user.totpSecret, token: code })).valid;
  if (!ok) {
    await db.loginAttempt.create({ data: { ip, email: s.user.email, success: false } });
    return { error: "কোডটি সঠিক নয়", needCode: true };
  }
  await markSessionVerified();
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}
