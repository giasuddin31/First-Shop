import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { taka, dateTime, sourceLabel, STATUS_LABEL } from "@/lib/format";
import Flash, { PageHeader } from "@/components/admin/Flash";
import StatusSelect from "@/components/admin/StatusSelect";
import { bulkOrderStatus } from "@/app/actions/admin/orders";
import { bulkSendToCourier, syncAllShipped } from "@/app/actions/admin/courier";
import { enabledCouriers } from "@/lib/couriers";
import { SubmitButton } from "@/components/admin/ui";
import type { Prisma, OrderStatus } from "@/generated/prisma/client";

export const metadata = { title: "অর্ডার" };
type SP = Promise<{ status?: string; q?: string; from?: string; to?: string; page?: string; saved?: string; deleted?: string }>;

export default async function Orders({ searchParams }: { searchParams: SP }) {
  const u = await requireAdmin("orders.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.OrderWhereInput = {};
  if (sp.status && sp.status in STATUS_LABEL) where.status = sp.status as OrderStatus;
  if (sp.q) {
    const n = Number(sp.q.replace(/^#/, ""));
    where.OR = [
      { phone: { contains: sp.q } },
      { customerName: { contains: sp.q } },
      ...(Number.isInteger(n) && n > 0 && n < 2e9 ? [{ number: n }] : []),
    ];
  }
  if (sp.from || sp.to) where.createdAt = { ...(sp.from ? { gte: new Date(`${sp.from}T00:00:00+06:00`) } : {}), ...(sp.to ? { lt: new Date(new Date(`${sp.to}T00:00:00+06:00`).getTime() + 864e5) } : {}) };

  const [orders, total, counts] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50, include: { items: { select: { name: true, quantity: true, color: true, size: true } } } }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], _count: true }),
  ]);
  // একই ফোনে আগের অর্ডারের হিসাব — ফেক অর্ডার চেনার জন্য
  const phones = [...new Set(orders.map((o) => o.phone))];
  const history = await db.order.groupBy({ by: ["phone", "status"], where: { phone: { in: phones } }, _count: true });
  const hist = (phone: string) => {
    const h = history.filter((x) => x.phone === phone);
    const all = h.reduce((s, x) => s + x._count, 0);
    const bad = h.filter((x) => x.status === "CANCELLED" || x.status === "RETURNED").reduce((s, x) => s + x._count, 0);
    return { all, bad };
  };
  const blocked = new Set((await db.blockedEntry.findMany({ where: { OR: [{ value: { in: phones } }, { value: { in: orders.map((o) => o.ip || "") } }] } })).map((b) => b.value));
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, saved: undefined, deleted: undefined, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/admin/orders?${p}`;
  };
  const canEdit = can(u.permissions, "orders.edit");
  const couriers = await enabledCouriers();

  return (
    <div>
      <PageHeader title="অর্ডার ম্যানেজমেন্ট">
        {canEdit && <Link href="/admin/orders/new" className="btn-primary text-sm">+ নতুন অর্ডার</Link>}
        {canEdit && couriers.length > 0 && <form action={syncAllShipped}><SubmitButton className="btn-outline text-sm">কুরিয়ার স্ট্যাটাস সিঙ্ক</SubmitButton></form>}
        <a href={`/api/admin/export/orders?${new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && ["status", "q", "from", "to"].includes(k)) as [string, string][])}`} className="btn-outline text-sm">CSV এক্সপোর্ট (কুরিয়ার)</a>
      </PageHeader>
      <Flash sp={sp} />
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        <Link href={qs({ status: undefined, page: undefined })} className={`rounded-full border px-3 py-1 ${!sp.status ? "border-teal-700 bg-teal-700 text-white" : "bg-white"}`}>সব</Link>
        {Object.entries(STATUS_LABEL).map(([k, v]) => (
          <Link key={k} href={qs({ status: k, page: undefined })} className={`rounded-full border px-3 py-1 ${sp.status === k ? "border-teal-700 bg-teal-700 text-white" : "bg-white"}`}>
            {v} ({counts.find((c) => c.status === k)?._count || 0})
          </Link>
        ))}
      </div>
      <form className="card mb-3 flex flex-wrap gap-2 p-3">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <input name="q" defaultValue={sp.q} placeholder="ফোন / নাম / অর্ডার নম্বর" className="input max-w-xs" />
        <input type="date" name="from" defaultValue={sp.from} className="input w-auto" />
        <input type="date" name="to" defaultValue={sp.to} className="input w-auto" />
        <button className="btn-primary text-sm">খুঁজুন</button>
      </form>

      <form action={bulkOrderStatus}>
        {canEdit && (
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            সিলেক্ট করা অর্ডার →
            <select name="status" className="input w-auto py-1">{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <SubmitButton className="btn-outline py-1 text-sm">একসাথে বদলান</SubmitButton>
            <button formAction="/admin/orders/print" formMethod="get" formTarget="_blank" name="type" value="invoice" className="btn-outline py-1 text-sm">ইনভয়েস প্রিন্ট</button>
            <button formAction="/admin/orders/print" formMethod="get" formTarget="_blank" name="type" value="label" className="btn-outline py-1 text-sm">লেবেল প্রিন্ট</button>
            {couriers.length > 0 && (
              <>
                <span className="ml-4">অথবা</span>
                <select name="courier" className="input w-auto py-1">{couriers.map((c) => <option key={c}>{c}</option>)}</select>
                <button formAction={bulkSendToCourier} className="btn-primary py-1 text-sm">কুরিয়ারে পাঠান</button>
              </>
            )}
          </div>
        )}
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr><th className="p-3"></th><th>অর্ডার</th><th>কাস্টমার</th><th>প্রোডাক্ট</th><th className="text-right">মোট</th><th className="pl-4">স্ট্যাটাস</th><th>সময়</th></tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const h = hist(o.phone);
                return (
                  <tr key={o.id} className="border-t border-gray-100 align-top hover:bg-gray-50">
                    <td className="p-3"><input type="checkbox" name="ids" value={o.id} /></td>
                    <td className="py-3"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-teal-700">#{o.number}</Link>
                      {o.source?.startsWith("landing:") && <div className="text-xs text-purple-700">ল্যান্ডিং</div>}
                      {o.source?.startsWith("manual:") && <div className="text-xs text-purple-700">{sourceLabel(o.source)}</div>}</td>
                    <td className="py-3">
                      <div className="font-medium">{o.customerName}</div>
                      <div className="text-gray-600">{o.phone} {blocked.has(o.phone) && <span className="rounded bg-red-600 px-1 text-xs text-white">ব্লকড</span>}</div>
                      <div className="text-xs text-gray-500">{o.district}</div>
                      {o.fraudRatio != null && <div className={`text-xs font-semibold ${o.fraudRatio < 50 ? "text-red-600" : o.fraudRatio < 80 ? "text-amber-700" : "text-green-700"}`} title={o.fraudNote || ""}>ডেলিভারি রেশিও {o.fraudRatio}%</div>}
                      {h.all > 1 && <div className={`text-xs ${h.bad ? "text-red-600" : "text-gray-500"}`}>মোট {h.all}টি অর্ডার{h.bad ? `, ${h.bad}টি ক্যান্সেল/রিটার্ন` : ""}</div>}
                    </td>
                    <td className="max-w-xs py-3 text-xs">{o.items.map((i, k) => <div key={k}>{i.name}{i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join("/")})` : ""} × {i.quantity}</div>)}</td>
                    <td className="py-3 text-right font-semibold">{taka(o.total)}{o.paymentStatus === "PAID" && <div className="text-xs font-normal text-green-700">অনলাইনে পেইড</div>}
                      {o.paymentStatus !== "PAID" && o.advancePaid > 0 && <div className="text-xs font-normal text-green-700">অগ্রিম {taka(o.advancePaid)} ✓</div>}
                      {o.advanceDue > o.advancePaid && <div className="text-xs font-normal text-amber-700">{o.advanceTrx ? "অগ্রিম মিলিয়ে দেখুন" : "অগ্রিম বাকি"}</div>}</td>
                    <td className="py-3 pl-4"><StatusSelect id={o.id} status={o.status} disabled={!canEdit} /></td>
                    <td className="py-3 text-xs text-gray-500">{dateTime(o.createdAt)}</td>
                  </tr>
                );
              })}
              {!orders.length && <tr><td colSpan={7} className="p-8 text-center text-gray-500">কোনো অর্ডার নেই</td></tr>}
            </tbody>
          </table>
        </div>
      </form>
      <div className="mt-4 flex items-center justify-between text-sm">
        <span>মোট {total}টি</span>
        <div className="flex gap-2">
          {page > 1 && <Link href={qs({ page: String(page - 1) })} className="btn-outline py-1">← আগের</Link>}
          {page * 50 < total && <Link href={qs({ page: String(page + 1) })} className="btn-outline py-1">পরের →</Link>}
        </div>
      </div>
    </div>
  );
}
