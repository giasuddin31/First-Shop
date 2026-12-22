import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { codDue } from "@/lib/due";
import { taka, dateTime } from "@/lib/format";
import PrintButton from "@/components/admin/PrintButton";

export const metadata = { title: "প্রিন্ট" };

/** একসাথে অনেক অর্ডারের ইনভয়েস (প্রতি পাতায় একটা) বা পার্সেল লেবেল (A4-এ ৮টা) */
export default async function BulkPrint({ searchParams }: { searchParams: Promise<{ ids?: string | string[]; type?: string }> }) {
  await requireAdmin("orders.view");
  const sp = await searchParams;
  const ids = (Array.isArray(sp.ids) ? sp.ids : (sp.ids || "").split(",")).filter(Boolean).slice(0, 200);
  const type = sp.type === "label" ? "label" : "invoice";
  const [orders, g] = await Promise.all([
    db.order.findMany({ where: { id: { in: ids } }, include: { items: true }, orderBy: { number: "asc" } }),
    getSetting("general"),
  ]);
  const items = (o: (typeof orders)[number]) => o.items.map((i) => `${i.name}${i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join("/")})` : ""} ×${i.quantity}`).join(", ");

  return (
    <div className="bg-white text-sm text-black">
      <style>{`@media print { aside, header, .no-print, button { display:none !important } main { padding:0 !important } body { background:#fff } .page { break-after: page } }
        @page { size: A4; margin: 8mm }`}</style>
      <div className="no-print mb-4 flex items-center gap-3">
        <PrintButton />
        <span className="text-gray-600">{orders.length}টি অর্ডার · {type === "label" ? "পার্সেল লেবেল" : "ইনভয়েস"}</span>
        {!orders.length && <span className="text-red-600">অর্ডার লিস্ট থেকে অর্ডার সিলেক্ট করে প্রিন্ট চাপুন</span>}
      </div>

      {type === "label" ? (
        <div className="grid grid-cols-2 gap-2">
          {orders.map((o) => (
            <div key={o.id} className="break-inside-avoid rounded border-2 border-dashed border-gray-500 p-3" style={{ minHeight: "66mm" }}>
              <div className="flex items-start justify-between border-b pb-1">
                <div><b className="text-base">{g.siteName}</b><div className="text-xs">{g.phone}</div></div>
                <div className="text-right"><div className="text-2xl font-black">#{o.number}</div>{o.courierName && <div className="text-xs font-semibold">{o.courierName} {o.trackingCode}</div>}</div>
              </div>
              <div className="mt-2 text-base"><b>{o.customerName}</b> · <b>{o.phone}</b></div>
              <div className="leading-snug">{o.address}, {o.district}</div>
              <div className="mt-1 line-clamp-2 text-xs text-gray-700">{items(o)}</div>
              <div className="mt-2 flex items-center justify-between border-t pt-1">
                <span className="text-xs">{dateTime(o.createdAt)}</span>
                <span className="text-lg font-black">COD: {taka(codDue(o))}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        orders.map((o) => (
          <div key={o.id} className="page mx-auto mb-8 max-w-2xl border-b pb-8 print:mb-0 print:border-0">
            <div className="flex justify-between border-b pb-4">
              <div><div className="text-xl font-bold">{g.siteName}</div><div>{g.address}</div><div>{g.phone}</div></div>
              <div className="text-right"><div className="text-lg font-bold">ইনভয়েস</div><div>#{o.number}</div><div>{dateTime(o.createdAt)}</div></div>
            </div>
            <div className="mt-4"><b>প্রাপক:</b> {o.customerName}<br />{o.phone}<br />{o.address}, {o.district}{o.notes && <><br />নোট: {o.notes}</>}</div>
            <table className="mt-4 w-full">
              <thead><tr className="border-b text-left"><th className="py-1">প্রোডাক্ট</th><th className="text-right">দাম</th><th className="text-right">পরিমাণ</th><th className="text-right">মোট</th></tr></thead>
              <tbody>{o.items.map((i) => <tr key={i.id} className="border-b"><td className="py-1">{i.name}{i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join("/")})` : ""}</td><td className="text-right">{taka(i.unitPrice)}</td><td className="text-right">{i.quantity}</td><td className="text-right">{taka(i.lineTotal)}</td></tr>)}</tbody>
            </table>
            <div className="ml-auto mt-3 max-w-xs space-y-1">
              <div className="flex justify-between"><span>সাবটোটাল</span><span>{taka(o.subtotal)}</span></div>
              {o.discount > 0 && <div className="flex justify-between"><span>ছাড়</span><span>-{taka(o.discount)}</span></div>}
              <div className="flex justify-between"><span>ডেলিভারি</span><span>{taka(o.deliveryCharge)}</span></div>
              {o.advancePaid > 0 && <div className="flex justify-between"><span>আগে পাওয়া গেছে</span><span>-{taka(o.advancePaid)}</span></div>}
              <div className="flex justify-between border-t pt-1 text-base font-bold"><span>COD আদায়</span><span>{taka(codDue(o))}</span></div>
            </div>
            {o.courierName && <div className="mt-4">কুরিয়ার: {o.courierName} {o.trackingCode && `· ${o.trackingCode}`}</div>}
          </div>
        ))
      )}
    </div>
  );
}
