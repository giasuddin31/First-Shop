import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS, permList } from "@/lib/permissions";
import { dateTime } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import type { User, Role } from "@/generated/prisma/client";
import { saveUser, saveRole, deleteRole } from "@/app/actions/admin/users";

export const metadata = { title: "ইউজার ও রোল" };

function UserForm({ u, roles }: { u?: User; roles: Role[] }) {
  return (
    <form action={saveUser} className="grid gap-3 sm:grid-cols-2">
      {u && <input type="hidden" name="id" value={u.id} />}
      <div><label className="label">নাম</label><input name="name" defaultValue={u?.name} required className="input" /></div>
      <div><label className="label">ইমেইল (লগইন)</label><input name="email" type="email" defaultValue={u?.email} required className="input" autoComplete="off" /></div>
      <div><label className="label">রোল</label><select name="roleId" defaultValue={u?.roleId} className="input">{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
      <div><label className="label">{u ? "নতুন পাসওয়ার্ড (না বদলালে খালি রাখুন)" : "পাসওয়ার্ড"}</label><input name="password" type="password" required={!u} className="input" autoComplete="new-password" /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={u?.active ?? true} /> অ্যাকাউন্ট চালু</label>
      {u?.totpEnabled && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reset2fa" /> 2FA রিসেট করুন (ফোন হারালে)</label>}
      <div className="sm:col-span-2"><SubmitButton className="btn-primary text-sm">{u ? "আপডেট" : "ইউজার তৈরি করুন"}</SubmitButton></div>
    </form>
  );
}

function RoleForm({ r }: { r?: Role }) {
  return (
    <form action={saveRole} className="space-y-3">
      {r && <input type="hidden" name="id" value={r.id} />}
      <input name="name" defaultValue={r?.name} required placeholder="রোলের নাম (যেমন: অর্ডার ম্যানেজার)" className="input" />
      <div className="grid gap-1 sm:grid-cols-2">
        {Object.entries(PERMISSIONS).map(([k, v]) => (
          <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" name="perm" value={k} defaultChecked={permList(r?.permissions).includes(k)} /> {v}</label>
        ))}
      </div>
      <SubmitButton className="btn-primary text-sm">{r ? "রোল আপডেট" : "রোল তৈরি করুন"}</SubmitButton>
    </form>
  );
}

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("users.manage");
  const sp = await searchParams;
  const [users, roles] = await Promise.all([
    db.user.findMany({ orderBy: { createdAt: "asc" }, include: { role: true } }),
    db.role.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { users: true } } } }),
  ]);
  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title="ইউজার ও রোল (পারমিশন)" />
      <Flash sp={sp} />
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-semibold">ইউজার</h2>
        <div className="space-y-2">
          {users.map((u) => (
            <details key={u.id} className="rounded-lg border p-3">
              <summary className="flex cursor-pointer flex-wrap gap-3 text-sm">
                <b>{u.name}</b><span>{u.email}</span><span className="rounded bg-gray-100 px-2">{u.role.name}</span>
                {u.totpEnabled && <span className="text-green-700">2FA ✓</span>}{!u.active && <span className="text-red-600">বন্ধ</span>}
                <span className="text-xs text-gray-500">শেষ লগইন: {u.lastLoginAt ? dateTime(u.lastLoginAt) : "—"}</span>
              </summary>
              <div className="mt-3 border-t pt-3"><UserForm u={u} roles={roles} /></div>
            </details>
          ))}
        </div>
        <div className="mt-4 rounded-lg border border-dashed p-4"><h3 className="mb-2 font-medium">নতুন ইউজার</h3><UserForm roles={roles} /></div>
        <p className="mt-2 text-xs text-gray-500">পাসওয়ার্ড কমপক্ষে ১০ অক্ষর, বড় হাতের অক্ষর, ছোট হাতের অক্ষর ও সংখ্যা থাকতে হবে।</p>
      </section>
      <section className="card p-5">
        <h2 className="mb-1 text-lg font-semibold">রোল</h2>
        <p className="mb-3 text-sm text-gray-600">প্রতিটা রোলের জন্য টিক দিয়ে ঠিক করুন সে কী দেখতে ও করতে পারবে।</p>
        <div className="space-y-2">
          {roles.map((r) => (
            <details key={r.id} className="rounded-lg border p-3">
              <summary className="cursor-pointer text-sm"><b>{r.name}</b> <span className="text-gray-500">· {r._count.users} জন · {permList(r.permissions).includes("*") ? "সব অনুমতি" : `${permList(r.permissions).length}টি অনুমতি`}</span></summary>
              {permList(r.permissions).includes("*") ? <p className="mt-2 text-sm text-gray-600">এই রোলের সব কিছুর অনুমতি আছে — বদলানো যায় না।</p> : (
                <div className="mt-3 border-t pt-3">
                  <RoleForm r={r} />
                  {!r.isSystem && <form action={deleteRole} className="mt-2"><input type="hidden" name="id" value={r.id} /><ConfirmSubmit className="text-xs text-red-600">রোল ডিলিট</ConfirmSubmit></form>}
                </div>
              )}
            </details>
          ))}
        </div>
        <div className="mt-4 rounded-lg border border-dashed p-4"><h3 className="mb-2 font-medium">নতুন রোল</h3><RoleForm /></div>
      </section>
    </div>
  );
}
