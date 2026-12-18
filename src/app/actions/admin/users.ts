"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { generateSecret, verify } from "otplib";
import { db } from "@/lib/db";
import { requireAdmin, hashPassword, passwordProblem, verifyPassword } from "@/lib/auth";
import { PERMISSIONS, permList } from "@/lib/permissions";

const s = (form: FormData, k: string) => String(form.get(k) || "").trim();
const back = (path: string, m: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(m)}`);

async function fullAccessCount(exceptUserId?: string) {
  const users = await db.user.findMany({ where: { active: true, NOT: exceptUserId ? { id: exceptUserId } : undefined }, select: { role: { select: { permissions: true } } } });
  return users.filter((u) => permList(u.role.permissions).includes("*")).length;
}

export async function saveUser(form: FormData) {
  const me = await requireAdmin("users.manage");
  const id = s(form, "id") || undefined;
  const email = s(form, "email").toLowerCase();
  const name = s(form, "name");
  const roleId = s(form, "roleId");
  const password = String(form.get("password") || "");
  const active = form.get("active") === "on";
  if (!email || !name || !roleId) back("/admin/users", "নাম, ইমেইল ও রোল দিন");
  if (!id || password) {
    const p = passwordProblem(password);
    if (p) back("/admin/users", p);
  }
  const role = await db.role.findUnique({ where: { id: roleId } });
  if (!role) back("/admin/users", "রোল পাওয়া যায়নি");
  if (id) {
    // শেষ ফুল-অ্যাক্সেস অ্যাকাউন্ট বন্ধ/নামিয়ে দেওয়া যাবে না
    const current = await db.user.findUnique({ where: { id }, include: { role: true } });
    const losingFull = current && permList(current.role.permissions).includes("*") && (!active || !permList(role!.permissions).includes("*"));
    if (losingFull && (await fullAccessCount(id)) === 0) back("/admin/users", "অন্তত একজন ফুল-অ্যাক্সেস ইউজার চালু রাখতে হবে");
    if (id === me.id && !active) back("/admin/users", "নিজের অ্যাকাউন্ট বন্ধ করা যাবে না");
    await db.user.update({
      where: { id },
      data: {
        name, email, roleId, active,
        ...(password ? { passwordHash: await hashPassword(password) } : {}),
        ...(form.get("reset2fa") === "on" ? { totpEnabled: false, totpSecret: null } : {}),
      },
    });
    if (id !== me.id && (!active || password)) await db.session.deleteMany({ where: { userId: id } });
  } else {
    if (await db.user.findUnique({ where: { email } })) back("/admin/users", "এই ইমেইলে আগে থেকেই ইউজার আছে");
    await db.user.create({ data: { name, email, roleId, active, passwordHash: await hashPassword(password) } });
  }
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=1");
}

export async function saveRole(form: FormData) {
  await requireAdmin("users.manage");
  const id = s(form, "id") || undefined;
  const name = s(form, "name");
  if (!name) back("/admin/users", "রোলের নাম দিন");
  const valid = Object.keys(PERMISSIONS);
  const permissions = form.getAll("perm").map(String).filter((p) => valid.includes(p));
  if (id) {
    const r = await db.role.findUnique({ where: { id } });
    if (r && permList(r.permissions).includes("*")) back("/admin/users", "ফুল অ্যাক্সেস রোল বদলানো যাবে না");
    await db.role.update({ where: { id }, data: { name, permissions } });
  } else {
    try {
      await db.role.create({ data: { name, permissions } });
    } catch {
      back("/admin/users", "এই নামে রোল আছে");
    }
  }
  redirect("/admin/users?saved=1");
}

export async function deleteRole(form: FormData) {
  await requireAdmin("users.manage");
  const r = await db.role.findUnique({ where: { id: s(form, "id") }, include: { _count: { select: { users: true } } } });
  if (!r || r.isSystem) back("/admin/users", "এই রোল মোছা যাবে না");
  if (r!._count.users) back("/admin/users", "এই রোলে ইউজার আছে, আগে তাদের অন্য রোলে দিন");
  await db.role.delete({ where: { id: r!.id } });
  redirect("/admin/users?deleted=1");
}

// ── নিজের অ্যাকাউন্ট ──
export async function changePassword(form: FormData) {
  const me = await requireAdmin();
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verifyPassword(String(form.get("current") || ""), u.passwordHash))) back("/admin/account", "বর্তমান পাসওয়ার্ড ভুল");
  const pw = String(form.get("password") || "");
  const p = passwordProblem(pw);
  if (p) back("/admin/account", p);
  if (pw !== form.get("confirm")) back("/admin/account", "দুটো পাসওয়ার্ড মেলেনি");
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(pw) } });
  redirect("/admin/account?saved=1");
}

export async function start2fa() {
  const me = await requireAdmin();
  await db.user.update({ where: { id: me.id }, data: { totpSecret: generateSecret(), totpEnabled: false } });
  redirect("/admin/account?setup=1");
}

export async function enable2fa(form: FormData) {
  const me = await requireAdmin();
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  const code = String(form.get("code") || "").replace(/\s/g, "");
  if (!u.totpSecret || !(await verify({ secret: u.totpSecret, token: code })).valid) back("/admin/account?setup=1", "কোড সঠিক নয়, আবার চেষ্টা করুন");
  await db.user.update({ where: { id: me.id }, data: { totpEnabled: true } });
  redirect("/admin/account?saved=1");
}

export async function disable2fa(form: FormData) {
  const me = await requireAdmin();
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verifyPassword(String(form.get("current") || ""), u.passwordHash))) back("/admin/account", "পাসওয়ার্ড ভুল");
  await db.user.update({ where: { id: me.id }, data: { totpEnabled: false, totpSecret: null } });
  redirect("/admin/account?saved=1");
}
