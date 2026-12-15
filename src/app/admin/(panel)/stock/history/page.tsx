import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { bnNum, dateTime } from "@/lib/format";
import { STOCK_TYPE_LABEL } from "@/lib/stock";
import { PageHeader } from "@/components/admin/Flash";
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "স্টকের হিস্ট্রি" };

export default async function StockHistory({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin("products.view");
  const sp = await searchParams;
  const where: Prisma.StockLogWhereInput = {};
  if (sp.product) where.productId = sp.product;
  if (sp.type && sp.type in STOCK_TYPE_LABEL) where.type = sp.type;
  const [logs, product] = await Promise.all([
    db.stockLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 300, include: { product: { select: { id: true, name: true } } } }),
    sp.product ? db.product.findUnique({ where: { id: sp.product }, select: { id: true, name: true, stock: true } }) : null,
  ]);
  const orderIds = [...new Set(logs.map((l) => l.orderId).filter(Boolean))] as string[];
  const orders = orderIds.length ? await db.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, number: true } }) : [];
  const num = new Map(orders.map((o) => [o.id, o.number]));
  const totalIn = logs.filter((l) => l.delta > 0).reduce((a, l) => a + l.delta, 0);
  const totalOut = logs.filter((l) => l.delta < 0).reduce((a, l) => a - l.delta, 0);

  return (
    <div>
      <PageHeader title={product ? `স্টকের হিস্ট্রি: ${product.name}` : "স্টকের হিস্ট্রি"}>
        <Link href="/admin/stock" className="btn-outline text-sm">← স্টক হিসাব</Link>
        {product && <Link href={`/admin/products/${product.id}`} className="btn-outline text-sm">প্রোডাক্ট এডিট</Link>}
      </PageHeader>
      <form className="card mb-3 flex flex-wrap items-center gap-2 p-3">
        {sp.product && <input type="hidden" name="product" value={sp.product} />}
        <select name="type" defaultValue={sp.type || ""} className="input w-auto">
          <option value="">সব ধরন</option>
          {Object.entries(STOCK_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-primary text-sm">দেখুন</button>
        <span className="ml-auto text-sm text-gray-600">
          {product && <>এখন স্টক <b>{bnNum(product.stock)}</b> · </>}এই তালিকায় এসেছে <b className="text-green-700">+{bnNum(totalIn)}</b> · গেছে <b className="text-red-600">−{bnNum(totalOut)}</b>
        </span>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-gray-50 text-left text-gray-600"><tr><th className="p-3">সময়</th>{!product && <th>প্রোডাক্ট</th>}<th>ধরন</th><th className="text-right">পরিমাণ</th><th className="text-right">পরে স্টক</th><th className="pl-4">নোট</th><th>কে</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t border-gray-100">
                <td className="whitespace-nowrap p-3 text-gray-600">{dateTime(l.createdAt)}</td>
                {!product && <td><Link href={`/admin/stock/history?product=${l.product.id}`} className="text-teal-800">{l.product.name}</Link></td>}
                <td>{STOCK_TYPE_LABEL[l.type] || l.type}</td>
                <td className={`text-right font-semibold ${l.delta > 0 ? "text-green-700" : "text-red-600"}`}>{l.delta > 0 ? "+" : "−"}{bnNum(Math.abs(l.delta))}</td>
                <td className="text-right">{bnNum(l.after)}</td>
                <td className="pl-4">{l.orderId && num.has(l.orderId) ? <Link href={`/admin/orders/${l.orderId}`} className="text-teal-700 underline">অর্ডার #{num.get(l.orderId)}</Link> : null}{l.orderId && l.note ? " · " : ""}{l.orderId && num.has(l.orderId) ? l.note?.replace(/^অর্ডার #\d+:?\s*/, "") : l.note}</td>
                <td className="text-gray-500">{l.userName || (l.type === "ORDER" ? "কাস্টমার" : "—")}</td>
              </tr>
            ))}
            {!logs.length && <tr><td colSpan={7} className="p-8 text-center text-gray-500">এখনো কোনো হিসাব নেই। অর্ডার এলে বা স্টক যোগ করলে এখানে দেখাবে।</td></tr>}
          </tbody>
        </table>
      </div>
      {logs.length === 300 && <p className="mt-2 text-xs text-gray-500">সর্বশেষ ৩০০টি দেখানো হচ্ছে।</p>}
    </div>
  );
}
