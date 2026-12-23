import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { taka, dateTime, sourceLabel, STATUS_LABEL } from "@/lib/format";
import { codDue } from "@/lib/due";
import { editBlockReason } from "@/lib/manual-order";
import Flash, { PageHeader } from "@/components/admin/Flash";
import StatusSelect from "@/components/admin/StatusSelect";
import { SubmitButton, ConfirmSubmit } from "@/components/admin/ui";
import { updateOrder, deleteOrder, blockFromOrder, recordAdvance } from "@/app/actions/admin/orders";
import { waLink } from "@/components/shop/SocialIcon";
import { enabledCouriers } from "@/lib/couriers";
import { getSetting } from "@/lib/settings";
import { sendToCourier, syncCourierStatus } from "@/app/actions/admin/courier";
import { setCourierCharge } from "@/app/actions/admin/finance";
import FraudPanel from "@/components/admin/FraudPanel";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> };

export default async function OrderDetail({ params, searchParams }: Props) {
  const u = await requireAdmin("orders.view");
  const { id } = await params;
  const sp = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { items: true, logs: { orderBy: { createdAt: "desc" } }, landingPage: { select: { title: true } } } });
  if (!o) notFound();
  const [history, blocks] = await Promise.all([
    db.order.findMany({ where: { phone: o.phone, NOT: { id: o.id } }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, number: true, status: true, total: true, createdAt: true } }),
    db.blockedEntry.findMany({ where: { OR: [{ type: "PHONE", value: o.phone }, { type: "IP", value: o.ip || "-" }] } }),
  ]);
  const [couriers, courierCfg] = await Promise.all([enabledCouriers(), getSetting("courier")]);
  const delivered = history.filter((h) => h.status === "DELIVERED").length;
  const bad = history.filter((h) => h.status === "CANCELLED" || h.status === "RETURNED").length;
  const edit = can(u.permissions, "orders.edit");
  const phoneBlocked = blocks.some((b) => b.type === "PHONE");
  const ipBlocked = blocks.some((b) => b.type === "IP");

  return (
    <div className="max-w-6xl">
      <PageHeader title={`অর্ডার #${o.number}`}>
        <Link href="/admin/orders" className="btn-outline text-sm">← সব অর্ডার</Link>
        {edit && !editBlockReason(o) && <Link href={`/admin/orders/${o.id}/edit`} className="btn-primary text-sm">প্রোডাক্ট/দাম এডিট</Link>}
        <Link href={`/admin/orders/${o.id}/invoice`} target="_blank" className="btn-outline text-sm">ইনভয়েস প্রিন্ট</Link>
        <a href={`tel:${o.phone}`} className="btn-outline text-sm">কল করুন</a>
        <a href={waLink(o.phone)} target="_blank" rel="noopener noreferrer" className="btn-outline text-sm">WhatsApp</a>
      </PageHeader>
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm text-gray-500">{dateTime(o.createdAt)} · {sourceLabel(o.source, o.landingPage?.title)}</div>
              <StatusSelect id={o.id} status={o.status} disabled={!edit} />
            </div>
            <table className="w-full text-sm">
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id} className="border-b border-gray-100">
                    <td className="py-2 pr-2">
                      {i.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.image} alt="" className="h-12 w-12 rounded object-cover" />
                      )}
                    </td>
                    <td className="py-2">
                      <div className="font-medium">{i.name}</div>
                      <div className="text-xs text-gray-500">{[i.color && `কালার: ${i.color}`, i.size && `সাইজ: ${i.size}`].filter(Boolean).join(" · ")}</div>
                      {i.isUpsell && <div className="text-xs text-purple-700">আপসেল {i.offerNote ? `— ${i.offerNote}` : ""}</div>}
                    </td>
                    <td className="py-2 text-right">{taka(i.unitPrice)} × {i.quantity}{i.discount ? <div className="text-xs text-green-700">-{taka(i.discount)}</div> : null}</td>
                    <td className="py-2 text-right font-semibold">{taka(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="ml-auto mt-3 max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><dt>সাবটোটাল</dt><dd>{taka(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between text-green-700"><dt>ছাড় {o.couponCode && `(${o.couponCode})`}</dt><dd>-{taka(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt>ডেলিভারি ({o.zone})</dt><dd>{taka(o.deliveryCharge)}</dd></div>
              <div className="flex justify-between border-t pt-1"><dt>মোট</dt><dd>{taka(o.total)}</dd></div>
              {o.advancePaid > 0 && <div className="flex justify-between text-green-700"><dt>{o.paymentStatus === "PAID" ? "অনলাইনে পরিশোধিত ✓" : `অগ্রিম পাওয়া গেছে ✓${o.advanceMethod ? ` (${o.advanceMethod})` : ""}`}</dt><dd>-{taka(o.advancePaid)}</dd></div>}
              <div className="flex justify-between border-t pt-1 text-base font-bold"><dt>COD আদায়যোগ্য</dt><dd>{taka(codDue(o))}</dd></div>
              {o.paymentMethod === "SSLCOMMERZ" && (
                <div className="rounded bg-gray-50 p-2 text-xs text-gray-600">
                  অনলাইন পেমেন্ট (SSLCommerz): <b>{PAY_LABEL[o.paymentStatus] ?? o.paymentStatus}</b>
                  {o.paymentVia && <> · {o.paymentVia}</>}
                  {o.paymentRef && <> · ref {o.paymentRef}</>}
                  {o.paymentTxnId && <> · tran_id {o.paymentTxnId}</>}
                </div>
              )}
            </dl>
          </div>

          {edit && o.paymentStatus !== "PAID" && !["DELIVERED", "CANCELLED", "RETURNED"].includes(o.status) && (
            <form action={recordAdvance} className="card p-4 text-sm">
              <input type="hidden" name="id" value={o.id} />
              <h2 className="font-semibold">অগ্রিম টাকা (bKash / Nagad)</h2>
              {o.advanceDue > o.advancePaid ? (
                <p className="mt-1 rounded bg-amber-50 p-2 text-amber-900">
                  অগ্রিম {taka(o.advanceDue)} চাওয়া হয়েছে ({o.advanceMethod}). {o.advanceTrx ? <>কাস্টমার TrxID দিয়েছেন <b>{o.advanceTrx}</b> — আপনার অ্যাপে মিলিয়ে দেখে নিচের বাটন চাপুন। টাকা না এলে ০ লিখে TrxID মুছে সেভ করুন।</> : "এখনো টাকা আসেনি।"}
                </p>
              ) : <p className="mt-1 text-xs text-gray-500">কাস্টমার আগে কিছু টাকা পাঠালে এখানে লিখুন — কুরিয়ারের COD থেকে বাদ যাবে।</p>}
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <label className="w-28 text-xs text-gray-500">টাকা<input name="amount" type="number" min={0} max={o.total} required defaultValue={o.advancePaid || o.advanceDue || ""} className="input py-1 text-sm text-gray-900" /></label>
                <label className="w-32 text-xs text-gray-500">মাধ্যম<input name="method" list="adv-methods" defaultValue={o.advanceMethod || "bKash"} className="input py-1 text-sm text-gray-900" /></label>
                <datalist id="adv-methods"><option value="bKash" /><option value="Nagad" /><option value="Rocket" /><option value="ব্যাংক" /></datalist>
                <label className="w-36 text-xs text-gray-500">TrxID<input name="trx" defaultValue={o.advanceTrx || ""} className="input py-1 text-sm text-gray-900" /></label>
                <SubmitButton className="btn-primary py-1.5 text-sm">টাকা পেয়েছি</SubmitButton>
              </div>
            </form>
          )}

          <form action={updateOrder} className="card grid gap-3 p-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={o.id} />
            <h2 className="font-semibold sm:col-span-2">কাস্টমার ও ডেলিভারি তথ্য</h2>
            <div><label className="label">নাম</label><input name="customerName" defaultValue={o.customerName} className="input" disabled={!edit} /></div>
            <div><label className="label">মোবাইল</label><input name="phone" defaultValue={o.phone} className="input" disabled={!edit} /></div>
            <div className="sm:col-span-2"><label className="label">ঠিকানা</label><input name="address" defaultValue={o.address} className="input" disabled={!edit} /></div>
            <div><label className="label">জেলা/এলাকা</label><input name="district" defaultValue={o.district} className="input" disabled={!edit} /></div>
            <div><label className="label">কাস্টমারের নোট</label><input name="notes" defaultValue={o.notes || ""} className="input" disabled={!edit} /></div>
            <div><label className="label">কুরিয়ার</label>
              <input name="courierName" list="couriers" defaultValue={o.courierName || ""} className="input" disabled={!edit} placeholder="Steadfast / Pathao / RedX" />
              <datalist id="couriers"><option value="Steadfast" /><option value="Pathao" /><option value="RedX" /><option value="Paperfly" /><option value="eCourier" /><option value="Sundarban" /></datalist>
            </div>
            <div><label className="label">ট্র্যাকিং/কনসাইনমেন্ট নম্বর</label><input name="trackingCode" defaultValue={o.trackingCode || ""} className="input" disabled={!edit} /></div>
            <div className="sm:col-span-2"><label className="label">অ্যাডমিন নোট (কাস্টমার দেখবে না)</label><textarea name="adminNote" rows={2} defaultValue={o.adminNote || ""} className="input" disabled={!edit} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="codCollected" defaultChecked={o.codCollected} disabled={!edit} /> COD টাকা আদায় হয়েছে</label>
            {edit && <div className="sm:col-span-2"><SubmitButton>সেভ করুন</SubmitButton></div>}
          </form>
        </div>

        <div className="space-y-4">
          <div className="card p-4 text-sm">
            <h2 className="mb-2 font-semibold">কুরিয়ার</h2>
            {o.consignmentId ? (
              <div className="space-y-1">
                <div><b>{o.courierName}</b> · কনসাইনমেন্ট {o.consignmentId}</div>
                {o.trackingCode && o.trackingCode !== o.consignmentId && <div>ট্র্যাকিং: {o.trackingCode}</div>}
                <div>কুরিয়ারের স্ট্যাটাস: <b>{o.courierStatus || "—"}</b></div>
                {o.courierSyncedAt && <div className="text-xs text-gray-500">আপডেট: {dateTime(o.courierSyncedAt)}</div>}
                {edit && <form action={syncCourierStatus}><input type="hidden" name="id" value={o.id} /><SubmitButton className="btn-outline mt-2 py-1 text-xs">স্ট্যাটাস আপডেট আনুন</SubmitButton></form>}
              </div>
            ) : o.status === "HOLD" ? (
              <p className="text-xs text-orange-800">অর্ডারটি হোল্ডে আছে — কাস্টমারকে কল করে যাচাই করুন, তারপর স্ট্যাটাস &quot;কনফার্ম&quot; করে কুরিয়ারে পাঠান।</p>
            ) : couriers.length && edit && o.status !== "CANCELLED" && o.status !== "RETURNED" ? (
              <form action={sendToCourier} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={o.id} />
                <select name="courier" className="input w-auto py-1">{couriers.map((c) => <option key={c}>{c}</option>)}</select>
                <SubmitButton className="btn-primary py-1 text-sm">কুরিয়ারে পাঠান</SubmitButton>
                <p className="w-full text-xs text-gray-500">COD {taka(codDue(o))} সহ পার্সেল বুক হবে, অর্ডার &quot;কুরিয়ারে পাঠানো&quot; হয়ে যাবে।</p>
              </form>
            ) : (
              <p className="text-xs text-gray-500">{couriers.length ? "এই অর্ডার কুরিয়ারে পাঠানো যাবে না।" : "সেটিংস > কুরিয়ারে Steadfast, Pathao, RedX, Paperfly বা eCourier API দিলে এখান থেকে এক ক্লিকে পার্সেল বুক করা যাবে।"}</p>
            )}
            {edit && (
              <form action={setCourierCharge} className="mt-3 flex items-end gap-2 border-t pt-3">
                <input type="hidden" name="id" value={o.id} />
                <div className="flex-1">
                  <label className="text-xs text-gray-600">কুরিয়ারের আসল চার্জ (লাভের হিসাবের জন্য)</label>
                  <input name="courierCharge" type="number" min={0} defaultValue={o.courierCharge ?? ""} placeholder="খালি = আনুমানিক" className="input py-1" />
                </div>
                <SubmitButton className="btn-outline py-1 text-xs">সেভ</SubmitButton>
              </form>
            )}
          </div>
          <div className="card p-4 text-sm">
            <h2 className="mb-2 font-semibold">ফেক অর্ডার যাচাই</h2>
            {o.fraudRatio != null && (
              <p className={`mb-2 rounded p-2 font-semibold ${o.fraudRatio < 50 ? "bg-red-50 text-red-700" : o.fraudRatio < 80 ? "bg-amber-50 text-amber-800" : "bg-green-50 text-green-800"}`}>
                অর্ডারের সময় ডেলিভারি রেশিও: {o.fraudRatio}%{o.fraudNote && <span className="block text-xs font-normal">{o.fraudNote}</span>}
              </p>
            )}
            <p>এই নম্বরে আগের অর্ডার: <b>{history.length}টি</b></p>
            <p className="text-green-700">ডেলিভারড: {delivered}টি</p>
            <p className={bad ? "font-semibold text-red-600" : ""}>ক্যান্সেল/রিটার্ন: {bad}টি</p>
            <p className="mt-2 text-xs text-gray-500">IP: {o.ip || "—"}</p>
            <p className="text-xs text-gray-500 break-all">ডিভাইস: {o.userAgent?.slice(0, 120) || "—"}</p>
            {can(u.permissions, "blocklist.edit") && (
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={blockFromOrder}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="type" value="PHONE" />
                  <ConfirmSubmit className="btn-outline py-1 text-xs text-red-700">{phoneBlocked ? "ফোন ব্লকড ✓" : "ফোন ব্লক করুন"}</ConfirmSubmit></form>
                {o.ip && <form action={blockFromOrder}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="type" value="IP" />
                  <ConfirmSubmit className="btn-outline py-1 text-xs text-red-700">{ipBlocked ? "IP ব্লকড ✓" : "IP ব্লক করুন"}</ConfirmSubmit></form>}
              </div>
            )}
            <FraudPanel phone={o.phone} auto={courierCfg.fraudCheckEnabled} />
            {history.length > 0 && (
              <ul className="mt-3 space-y-1 border-t pt-2 text-xs">
                {history.map((h) => <li key={h.id} className="flex justify-between"><Link href={`/admin/orders/${h.id}`} className="text-teal-700">#{h.number}</Link><span>{STATUS_LABEL[h.status]}</span><span>{taka(h.total)}</span></li>)}
              </ul>
            )}
          </div>
          <div className="card p-4 text-sm">
            <h2 className="mb-2 font-semibold">হিস্টরি</h2>
            <ul className="space-y-2">
              {o.logs.map((l) => <li key={l.id}><div>{l.message}</div><div className="text-xs text-gray-500">{dateTime(l.createdAt)}{l.userName ? ` · ${l.userName}` : ""}</div></li>)}
            </ul>
          </div>
          {can(u.permissions, "orders.delete") && (
            <form action={deleteOrder}><input type="hidden" name="id" value={o.id} /><ConfirmSubmit>অর্ডার ডিলিট</ConfirmSubmit></form>
          )}
        </div>
      </div>
    </div>
  );
}

const PAY_LABEL: Record<string, string> = {
  PAID: "পরিশোধিত",
  PENDING: "অপেক্ষমাণ (কাস্টমার গেটওয়েতে)",
  FAILED: "ব্যর্থ — COD হিসেবে ধরুন বা কাস্টমারকে আবার লিংক দিন",
  CANCELLED: "কাস্টমার বাতিল করেছেন",
  UNPAID: "পরিশোধ হয়নি",
};
