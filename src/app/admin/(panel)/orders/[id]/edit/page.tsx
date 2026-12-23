import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { editBlockReason } from "@/lib/manual-order";
import { orderFormData } from "@/lib/order-form-data";
import { PageHeader } from "@/components/admin/Flash";
import OrderForm from "@/components/admin/OrderForm";

export const metadata = { title: "অর্ডার এডিট" };

export default async function EditOrder({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("orders.edit");
  const { id } = await params;
  const [data, o] = await Promise.all([orderFormData(), db.order.findUnique({ where: { id }, include: { items: true } })]);
  if (!o) notFound();
  const blocked = editBlockReason(o);
  if (blocked) redirect(`/admin/orders/${id}?error=${encodeURIComponent(blocked)}`);
  return (
    <div className="max-w-6xl">
      <PageHeader title={`অর্ডার #${o.number} — এডিট`}><Link href={`/admin/orders/${o.id}`} className="btn-outline text-sm">← অর্ডারে ফিরুন</Link></PageHeader>
      <OrderForm {...data} initial={{
        id: o.id, name: o.customerName, phone: o.phone, address: o.address, notes: o.notes || "",
        locationId: "", district: o.district, deliveryCharge: o.deliveryCharge, discount: o.discount,
        lines: o.items.map((i) => {
          // পুরনো অর্ডারে কালার/সাইজের শুধু নাম সেভ আছে
          const p = data.products.find((x) => x.id === i.productId);
          return {
            itemId: i.id, productId: i.productId, name: i.name, label: [i.color, i.size].filter(Boolean).join(" / "),
            colorId: i.colorId ?? p?.colors.find((c) => c.name === i.color)?.id ?? null, sizeId: i.sizeId ?? p?.sizes.find((s) => s.name === i.size)?.id ?? null,
            quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount,
          };
        }),
      }} />
    </div>
  );
}
