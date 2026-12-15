import { notFound } from "next/navigation";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { taka } from "@/lib/format";
import PurchaseTracker from "@/components/shop/PurchaseTracker";

export const metadata = { title: "ধন্যবাদ", robots: { index: false } };

export default async function ThankYou({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await db.order.findUnique({ where: { publicToken: token }, include: { items: true } });
  if (!order) notFound();
  const { checkout, general } = await getSettings("checkout", "general");
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PurchaseTracker
        orderId={order.id}
        orderNumber={order.number}
        value={order.total}
        items={order.items.map((i) => ({ id: i.productId || i.name, name: i.name, price: i.unitPrice, quantity: i.quantity }))}
      />
      <div className="text-center">
        <CheckCircle2 className="mx-auto text-green-600" size={64} />
        <h1 className="mt-4 text-2xl font-bold">ধন্যবাদ, {order.customerName}!</h1>
        <p className="mt-2 text-gray-600">{checkout.thankYouText}</p>
        <p className="mt-3 inline-block rounded-lg bg-gray-100 px-4 py-2 font-semibold">অর্ডার নম্বর: #{order.number}</p>
      </div>
      <div className="card mt-8 p-5">
        <h2 className="mb-3 font-bold">অর্ডার সামারি</h2>
        <ul className="divide-y divide-gray-100 text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2">
              <span>{i.name}{i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join(" / ")})` : ""} × {i.quantity}{i.offerNote ? ` — 🎁 ${i.offerNote}` : ""}</span>
              <span className="font-medium">{taka(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-gray-200 pt-3 text-sm">
          <div className="flex justify-between"><dt>সাবটোটাল</dt><dd>{taka(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between text-green-700"><dt>ছাড়</dt><dd>-{taka(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt>ডেলিভারি চার্জ</dt><dd>{order.deliveryCharge ? taka(order.deliveryCharge) : "ফ্রি"}</dd></div>
          <div className="flex justify-between text-lg font-bold"><dt>সর্বমোট (ক্যাশ অন ডেলিভারি)</dt><dd className="text-brand">{taka(order.total)}</dd></div>
        </dl>
        <div className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
          <div><b>ডেলিভারি ঠিকানা:</b> {order.address}, {order.district}</div>
          <div><b>মোবাইল:</b> {order.phone}</div>
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-gray-600">যেকোনো প্রয়োজনে কল করুন: <a href={`tel:${general.phone}`} className="font-semibold text-brand">{general.phone}</a></p>
      <div className="mt-6 text-center"><Link href="/" className="btn-outline">হোমপেজে ফিরে যান</Link></div>
    </div>
  );
}
