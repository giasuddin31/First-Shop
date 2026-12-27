"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { clientInfo } from "@/lib/request";
import { rateLimit } from "@/lib/rate-limit";
import { deleteAvatar, saveAvatar } from "@/lib/uploads";
import { deleteCustomerData } from "@/lib/customer-delete";
import { UserError } from "@/lib/stock";
import { revalidatePath } from "next/cache";
import {
  CUSTOMER_LOCK_MINUTES, CUSTOMER_MAX_FAILED, createCustomerSession, currentCustomer,
  customerPasswordProblem, destroyCustomerSession, revokeCustomerSessions,
} from "@/lib/customer-auth";

// ফর্ম রিসেট হলেও নম্বর যেন আবার লিখতে না হয়, তাই ফেরত পাঠানো হয়
export type AccountState = { error?: string; phone?: string; orderNumber?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) || "").trim();

/** লগইন: মোবাইল নম্বর + পাসওয়ার্ড */
export async function customerLogin(_: AccountState, form: FormData): Promise<AccountState> {
  const phone = normalizePhone(str(form, "phone"));
  const password = String(form.get("password") || "");
  const { ip } = await clientInfo();
  if (!rateLimit(`clogin:${ip}`, 20, 15 * 60_000)) return { phone: str(form, "phone"), error: "অনেকবার চেষ্টা হয়েছে, ১৫ মিনিট পর আবার চেষ্টা করুন" };
  if (!phone || !password) return { phone: str(form, "phone"), error: "মোবাইল নম্বর ও পাসওয়ার্ড দিন" };
  const c = await db.customer.findUnique({ where: { phone } });
  if (c?.lockedUntil && c.lockedUntil > new Date()) return { phone: str(form, "phone"), error: `অনেকবার ভুল পাসওয়ার্ড — ${CUSTOMER_LOCK_MINUTES} মিনিট পর চেষ্টা করুন` };
  if (!c?.passwordHash) return { phone: str(form, "phone"), error: "এই নম্বরে এখনো অ্যাকাউন্ট খোলা হয়নি। নিচের \"প্রথমবার / পাসওয়ার্ড ভুলে গেছেন\" থেকে খুলুন।" };
  if (!(await verifyPassword(password, c.passwordHash))) {
    const failed = c.failedLogins + 1;
    await db.customer.update({
      where: { id: c.id },
      data: failed >= CUSTOMER_MAX_FAILED ? { failedLogins: 0, lockedUntil: new Date(Date.now() + CUSTOMER_LOCK_MINUTES * 60_000) } : { failedLogins: failed },
    });
    return { phone: str(form, "phone"), error: "মোবাইল নম্বর বা পাসওয়ার্ড ভুল" };
  }
  await db.customer.update({ where: { id: c.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createCustomerSession(c.id);
  redirect("/account");
}

/**
 * প্রথমবার অ্যাকাউন্ট খোলা / পাসওয়ার্ড ভুলে গেলে।
 * প্রমাণ হিসেবে লাগে: ধন্যবাদ পেজের লিংক (token) অথবা মোবাইল নম্বর + যেকোনো একটা অর্ডার নম্বর।
 */
export async function customerSetPassword(_: AccountState, form: FormData): Promise<AccountState> {
  const { ip } = await clientInfo();
  if (!rateLimit(`csetup:${ip}`, 10, 60 * 60_000)) return { phone: str(form, "phone"), orderNumber: str(form, "orderNumber"), error: "অনেকবার চেষ্টা হয়েছে, এক ঘণ্টা পর আবার চেষ্টা করুন" };
  const password = String(form.get("password") || "");
  const problem = customerPasswordProblem(password);
  if (problem) return { phone: str(form, "phone"), orderNumber: str(form, "orderNumber"), error: problem };
  if (password !== String(form.get("password2") || "")) return { phone: str(form, "phone"), orderNumber: str(form, "orderNumber"), error: "দুই ঘরের পাসওয়ার্ড মেলেনি" };

  let customerId: string | null = null;
  const token = str(form, "token");
  if (token) {
    const o = await db.order.findUnique({ where: { publicToken: token }, select: { customerId: true, customer: { select: { passwordHash: true } } } });
    // লিংক দিয়ে শুধু প্রথমবার পাসওয়ার্ড সেট করা যায়; পরে বদলাতে মোবাইল + অর্ডার নম্বর লাগবে
    if (o?.customer?.passwordHash) return { phone: str(form, "phone"), orderNumber: str(form, "orderNumber"), error: "এই নম্বরে অ্যাকাউন্ট আগে থেকেই আছে। লগইন করুন, বা পাসওয়ার্ড ভুলে গেলে মোবাইল + অর্ডার নম্বর দিয়ে নতুন পাসওয়ার্ড দিন।" };
    customerId = o?.customerId ?? null;
  } else {
    const phone = normalizePhone(str(form, "phone"));
    const num = Number(str(form, "orderNumber").replace(/[^\d০-৯]/g, "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))));
    if (!phone || !num) return { phone: str(form, "phone"), orderNumber: str(form, "orderNumber"), error: "মোবাইল নম্বর ও অর্ডার নম্বর দিন" };
    if (!rateLimit(`csetup-phone:${phone}`, 5, 60 * 60_000)) return { phone: str(form, "phone"), orderNumber: str(form, "orderNumber"), error: "এই নম্বরে অনেকবার চেষ্টা হয়েছে, এক ঘণ্টা পর চেষ্টা করুন" };
    const o = await db.order.findFirst({ where: { number: num, phone }, select: { customerId: true } });
    customerId = o?.customerId ?? null;
  }
  if (!customerId) return { phone: str(form, "phone"), orderNumber: str(form, "orderNumber"), error: "তথ্য মেলেনি। অর্ডারের সময় দেওয়া মোবাইল নম্বর আর অর্ডার নম্বর (যেমন #১২) ঠিকমতো দিন।" };
  await db.customer.update({ where: { id: customerId }, data: { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null } });
  await revokeCustomerSessions(customerId);
  await createCustomerSession(customerId);
  redirect("/account?welcome=1");
}

export async function customerLogout() {
  await destroyCustomerSession();
  redirect("/account/login");
}

/** কাস্টমার নিজের নাম/ঠিকানা বদলাতে পারে (মোবাইল নম্বর বদলানো যায় না) */
export async function updateCustomerProfile(form: FormData) {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const name = str(form, "name").slice(0, 100);
  const address = str(form, "address").slice(0, 300);
  if (name) await db.customer.update({ where: { id: c.id }, data: { name, address: address || c.address } });
  redirect("/account?saved=1");
}

/** কাস্টমার নিজেই নিজের অ্যাকাউন্ট মুছে ফেলে (পাসওয়ার্ড দিয়ে নিশ্চিত করে) */
export async function deleteMyAccount(_: AccountState, form: FormData): Promise<AccountState> {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  if (!rateLimit(`cdelete:${c.id}`, 5, 15 * 60_000)) return { error: "অনেকবার চেষ্টা হয়েছে, ১৫ মিনিট পর আবার চেষ্টা করুন" };
  if (!c.passwordHash || !(await verifyPassword(String(form.get("password") || ""), c.passwordHash))) return { error: "পাসওয়ার্ড ভুল" };
  try {
    await deleteCustomerData(c.id);
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    throw e;
  }
  await destroyCustomerSession();
  redirect("/account/delete?done=1");
}

export type AvatarState = { error?: string; ok?: string } | undefined;

/** কাস্টমার নিজের প্রোফাইল ছবি আপলোড / বদলায় */
export async function uploadCustomerAvatar(_: AvatarState, form: FormData): Promise<AvatarState> {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  if (!rateLimit(`avatar:${c.id}`, 10, 60 * 60_000)) return { error: "অনেকবার ছবি বদলানো হয়েছে, এক ঘণ্টা পর চেষ্টা করুন" };
  const file = form.get("avatar");
  if (!(file instanceof File) || !file.size) return { error: "একটা ছবি বাছাই করুন" };
  let url: string;
  try {
    url = await saveAvatar(file);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "ছবি আপলোড হয়নি" };
  }
  await db.customer.update({ where: { id: c.id }, data: { avatar: url } });
  await deleteAvatar(c.avatar);
  revalidatePath("/", "layout");
  return { ok: "ছবি সেভ হয়েছে" };
}

/** প্রোফাইল ছবি মুছে ফেলা */
export async function removeCustomerAvatar(_: AvatarState): Promise<AvatarState> {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  if (c.avatar) {
    await db.customer.update({ where: { id: c.id }, data: { avatar: null } });
    await deleteAvatar(c.avatar);
  }
  revalidatePath("/", "layout");
  return { ok: "ছবি সরানো হয়েছে" };
}
