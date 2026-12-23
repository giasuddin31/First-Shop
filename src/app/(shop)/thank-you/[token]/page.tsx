import { notFound } from "next/navigation";
import Link from "next/link";
import CartSuggestions from "@/components/shop/CartSuggestions";
import { CheckCircle2, CreditCard } from "lucide-react";
import { onlinePaymentEnabled } from "@/lib/sslcommerz";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { currentCustomer } from "@/lib/customer-auth";
import { taka } from "@/lib/format";
import { codDue } from "@/lib/due";
import PurchaseTracker from "@/components/shop/PurchaseTracker";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT, pick, placeName } from "@/lib/i18n";


export async function generateMetadata() {
  return { title: makeT(await getLang())("ধন্যবাদ"), robots: { index: false } };
}

export default async function ThankYou({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await db.order.findUnique({ where: { publicToken: token }, include: { items: true } });
  if (!order) notFound();
  const lang = await getLang();
  const t = makeT(lang);
  // অর্ডারে নাম বাংলায় সেভ থাকে — ইংরেজিতে প্রোডাক্টের ইংরেজি নাম
  const enNames = lang === "en"
    ? new Map((await db.product.findMany({ where: { id: { in: order.items.map((i) => i.productId!).filter(Boolean) } }, select: { id: true, nameEn: true } })).map((p) => [p.id, p.nameEn]))
    : new Map<string, string | null>();
  const [{ checkout, general, rewards }, me, cust] = localize(lang, await Promise.all([
    getSettings("checkout", "general", "rewards"),
    currentCustomer(),
    order.customerId ? db.customer.findUnique({ where: { id: order.customerId }, select: { passwordHash: true } }) : null,
  ]));
  const hasAccount = !!cust?.passwordHash;
  const paid = order.paymentStatus === "PAID";
  // অনলাইনে পেমেন্ট শুরু করে শেষ করেননি (ব্যর্থ/বাতিল) — আবার চেষ্টার বাটন
  const payPending = !paid && order.paymentMethod === "SSLCOMMERZ" && order.status !== "CANCELLED" && order.status !== "RETURNED";
  // অগ্রিম চাওয়া হয়েছে কিন্তু এখনো নিশ্চিত হয়নি
  const active = order.status !== "CANCELLED" && order.status !== "RETURNED" && order.status !== "DELIVERED";
  const advPending = active && !paid && !payPending && order.advanceDue > order.advancePaid;
  const advPaid = !paid && order.advancePaid > 0;
  const canPay = (payPending || (advPending && !order.advanceTrx)) && (await onlinePaymentEnabled());
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mx-auto max-w-2xl">
      <PurchaseTracker
        orderId={order.id}
        orderNumber={order.number}
        value={order.total}
        items={order.items.map((i) => ({ id: i.productId || i.name, name: i.name, price: i.unitPrice, quantity: i.quantity }))}
      />
      <div className="text-center">
        <CheckCircle2 className="mx-auto text-green-600" size={64} />
        <h1 className="mt-4 text-2xl font-bold">{t("ধন্যবাদ, {name}!", { name: order.customerName })}</h1>
        <p className="mt-2 text-gray-600">{checkout.thankYouText}</p>
        <p className="mt-3 inline-block rounded-lg bg-gray-100 px-4 py-2 font-semibold">{t("অর্ডার নম্বর")}: #{order.number}</p>
      </div>
      {paid && (
        <div className="mt-6 flex items-center gap-3 rounded-xl bg-green-50 p-4 text-green-800">
          <CreditCard className="shrink-0" />
          <div>
            <div className="font-bold">{t("অনলাইনে {amount} পরিশোধ হয়েছে", { amount: taka(order.paidAmount ?? order.total) })}</div>
            {order.paymentRef && <div className="text-sm">{t("ট্রানজ্যাকশন")}: {order.paymentRef}{order.paymentVia ? ` (${order.paymentVia})` : ""}</div>}
          </div>
        </div>
      )}
      {advPaid && (
        <div className="mt-6 flex items-center gap-3 rounded-xl bg-green-50 p-4 text-green-800">
          <CreditCard className="shrink-0" />
          <div className="font-bold">{t("অগ্রিম {amount} পাওয়া গেছে", { amount: taka(order.advancePaid) })}</div>
        </div>
      )}
      {advPending && (
        <div className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-900">
          <div className="font-bold">{t("অগ্রিম {amount}", { amount: taka(order.advanceDue) })}</div>
          <p className="mt-1 text-sm">{order.advanceTrx ? <>{t("আপনার TrxID পেয়েছি, মিলিয়ে দেখে অর্ডার নিশ্চিত করা হবে।")} ({order.advanceTrx})</> : t("অগ্রিম পেমেন্ট এখনো সম্পন্ন হয়নি। পেমেন্ট হলে অর্ডার নিশ্চিত হবে।")}</p>
          {canPay && (
            <form action="/api/payment/sslcommerz/start" method="post" className="mt-3">
              <input type="hidden" name="t" value={order.publicToken} />
              <button className="btn-accent">{t("এখন অগ্রিম দিন")} — {taka(order.advanceDue - order.advancePaid)}</button>
            </form>
          )}
        </div>
      )}
      {payPending && (
        <div className="mt-6 rounded-xl bg-amber-50 p-4 text-amber-900">
          <div className="font-bold">{t("অনলাইন পেমেন্ট সম্পন্ন হয়নি")}</div>
          <p className="mt-1 text-sm">{t("আপনার অর্ডার আমরা পেয়েছি। চাইলে আবার অনলাইনে পেমেন্ট করুন, অথবা পণ্য হাতে পেয়ে টাকা দিন।")}</p>
          {canPay && (
            <form action="/api/payment/sslcommerz/start" method="post" className="mt-3">
              <input type="hidden" name="t" value={order.publicToken} />
              <button className="btn-accent">{t("এখন পেমেন্ট করুন")} — {taka(order.total)}</button>
            </form>
          )}
        </div>
      )}
      <div className="card mt-8 p-5">
        <h2 className="mb-3 font-bold">{t("অর্ডার সামারি")}</h2>
        <ul className="divide-y divide-gray-100 text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2">
              <span>{pick(lang, i.name, i.productId ? enNames.get(i.productId) : null)}{i.color || i.size ? ` (${[i.color && pick(lang, i.color), i.size].filter(Boolean).join(" / ")})` : ""} × {i.quantity}{i.offerNote ? ` — 🎁 ${pick(lang, i.offerNote)}` : ""}</span>
              <span className="font-medium">{taka(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-gray-200 pt-3 text-sm">
          <div className="flex justify-between"><dt>{t("সাবটোটাল")}</dt><dd>{taka(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between text-green-700"><dt>{t("ছাড়")}</dt><dd>-{taka(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt>{t("ডেলিভারি চার্জ")}</dt><dd>{order.deliveryCharge ? taka(order.deliveryCharge) : t("ফ্রি")}</dd></div>
          <div className="flex justify-between text-lg font-bold"><dt>{paid ? t("সর্বমোট (পরিশোধিত)") : t("সর্বমোট (ক্যাশ অন ডেলিভারি)")}</dt><dd className="text-brand">{taka(order.total)}</dd></div>
          {!paid && order.advancePaid > 0 && <div className="flex justify-between font-semibold"><dt>{t("পণ্য হাতে পেয়ে দেবেন")}</dt><dd>{taka(codDue(order))}</dd></div>}
        </dl>
        <div className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
          <div><b>{t("ডেলিভারি ঠিকানা")}:</b> {order.address}, {placeName(lang, order.district)}</div>
          <div><b>{t("মোবাইল")}:</b> {order.phone}</div>
        </div>
      </div>
      {rewards.enabled && order.customerId && (
        <div className="mt-6 rounded-2xl bg-brand p-5 text-white">
          <div className="text-lg font-bold">🎁 {order.points > 0 ? t("এই অর্ডার ডেলিভারি হলে পাবেন {n} পয়েন্ট", { n: order.points }) : t("পয়েন্ট জমিয়ে গিফট পান")}</div>
          <p className="mt-1 text-sm text-white/85">{rewards.note}</p>
          {me ? (
            <Link href="/account" className="btn-accent mt-4">{t("আমার অ্যাকাউন্ট দেখুন")}</Link>
          ) : hasAccount ? (
            <Link href="/account/login" className="btn-accent mt-4">{t("লগইন করে পয়েন্ট দেখুন")}</Link>
          ) : (
            <Link href={`/account/login?t=${order.publicToken}`} className="btn-accent mt-4">{t("এক ক্লিকে অ্যাকাউন্ট খুলুন")}</Link>
          )}
        </div>
      )}
      <p className="mt-6 text-center text-sm text-gray-600">{t("যেকোনো প্রয়োজনে কল করুন")}: <a href={`tel:${general.phone}`} className="font-semibold text-brand">{general.phone}</a></p>
      <div className="mt-6 text-center"><Link href="/track" className="btn-outline mr-2">{t("অর্ডার ট্র্যাক")}</Link><Link href="/" className="btn-outline">{t("হোমপেজে ফিরে যান")}</Link></div>
      </div>
      <CartSuggestions title={t("আপনার অর্ডারের সাথে মিলিয়ে আরও প্রোডাক্ট")} productIds={order.items.map((i) => i.productId).filter((x): x is string => !!x)} />
    </div>
  );
}
