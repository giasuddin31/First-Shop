import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { orderFormData } from "@/lib/order-form-data";
import { PageHeader } from "@/components/admin/Flash";
import OrderForm, { type FormLine } from "@/components/admin/OrderForm";

export const metadata = { title: "নতুন অর্ডার" };

/** ফোন/Facebook-এর অর্ডার। ?abandoned=<id> দিলে অসম্পূর্ণ চেকআউটের তথ্য আগে থেকে বসে */
export default async function NewOrder({ searchParams }: { searchParams: Promise<{ abandoned?: string }> }) {
  await requireAdmin("orders.edit");
  const { abandoned } = await searchParams;
  const [data, a] = await Promise.all([orderFormData(), abandoned ? db.abandonedCheckout.findUnique({ where: { id: abandoned } }) : null]);
  const loc = a?.district ? data.locations.find((l) => l.name === a.district) : undefined;
  const lines: FormLine[] = ((a?.cart as { productId: string; colorId?: string | null; sizeId?: string | null; quantity: number }[] | undefined) ?? []).flatMap((c) => {
    const p = data.products.find((x) => x.id === c.productId);
    if (!p) return [];
    const size = p.sizes.find((s) => s.id === c.sizeId);
    return [{ productId: p.id, name: p.name, colorId: p.colors.find((x) => x.id === c.colorId)?.id ?? null, sizeId: size?.id ?? null, quantity: c.quantity, unitPrice: p.price + (size?.priceDiff ?? 0), discount: 0 }];
  });
  return (
    <div className="max-w-6xl">
      <PageHeader title="নতুন অর্ডার"><Link href={a ? "/admin/abandoned" : "/admin/orders"} className="btn-outline text-sm">← ফিরে যান</Link></PageHeader>
      <OrderForm {...data} initial={{
        abandonedId: a?.id, name: a?.name || "", phone: a?.phone || "", address: a?.address || "", notes: "",
        locationId: loc?.id || "", deliveryCharge: loc?.charge ?? 0, discount: 0, source: "phone", lines,
      }} />
    </div>
  );
}
