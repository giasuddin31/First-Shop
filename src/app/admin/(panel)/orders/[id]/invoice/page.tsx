import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { codDue } from "@/lib/due";
import { taka, dateTime } from "@/lib/format";
import PrintButton from "@/components/admin/PrintButton";

export default async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("orders.view");
  const { id } = await params;
  const [o, g] = await Promise.all([db.order.findUnique({ where: { id }, include: { items: true } }), getSetting("general")]);
  if (!o) notFound();
  return (
    <div className="mx-auto max-w-2xl bg-white p-8 text-sm print:p-0">
      <style>{`@media print { aside, header, .no-print, button { display:none !important } main { padding:0 !important } body { background:#fff } }`}</style>
      <div className="no-print mb-4"><PrintButton /></div>
      <div className="flex justify-between border-b pb-4">
        <div>{g.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={g.logo} alt={g.siteName} className="mb-1 h-10 w-auto" />
        ) : <div className="text-xl font-bold">{g.siteName}</div>}<div>{g.address}</div><div>{g.phone}</div></div>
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
      <p className="mt-8 text-center text-xs text-gray-500">আমাদের থেকে কেনার জন্য ধন্যবাদ!</p>
    </div>
  );
}
