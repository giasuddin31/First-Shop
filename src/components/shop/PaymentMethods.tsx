import { Banknote } from "lucide-react";

// ফুটারের উপরে দেখানো পেমেন্ট মেথড — আইকনগুলো public/payments/ ফোল্ডারে
export const PAYMENT_METHODS = [
  { key: "payBkash", name: "bKash", src: "/payments/bkash.svg" },
  { key: "payNagad", name: "Nagad", src: "/payments/nagad.svg" },
  { key: "payRocket", name: "Rocket", src: "/payments/rocket.svg" },
  { key: "payUpay", name: "Upay", src: "/payments/upay.svg" },
] as const;

export function PaymentMethods({ title, enabled, cod, codLabel }: {
  title: string; enabled: Record<string, unknown>; cod: boolean; codLabel: string;
}) {
  const list = PAYMENT_METHODS.filter((m) => enabled[m.key]);
  if (!list.length && !cod) return null;
  return (
    <section aria-label={title} className="mt-16 border-t border-gray-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 py-5 md:flex-row md:justify-between">
        <div className="text-sm font-bold uppercase tracking-wide text-gray-900">{title}</div>
        <ul className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {cod && (
            <li className="flex h-10 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold text-brand ring-1 ring-gray-200 sm:h-12">
              <Banknote size={20} /> {codLabel}
            </li>
          )}
          {list.map((m) => (
            <li key={m.key} className="rounded-lg ring-1 ring-gray-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.src} alt={m.name} title={m.name} width={120} height={48} loading="lazy" className="h-10 w-auto sm:h-12" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
