"use client";
import { useActionState } from "react";
import { Check, Loader2 } from "lucide-react";
import { trackOrder } from "@/app/actions/track";
import { dateTime, STATUS_COLOR, STATUS_LABEL, taka } from "@/lib/format";
import { useT } from "./LangProvider";

const STEPS = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];
const STEP_LABEL: Record<string, string> = { PENDING: "অর্ডার পেয়েছি", CONFIRMED: "কনফার্ম", SHIPPED: "কুরিয়ারে পাঠানো", DELIVERED: "ডেলিভারড" };

export default function TrackForm() {
  const t = useT();
  const [r, action, pending] = useActionState(trackOrder, {});
  const o = r.order;
  const at = o ? STEPS.indexOf(o.status) : -1;
  return (
    <>
      <form action={action} className="card space-y-4 p-5">
        <div><label className="label" htmlFor="tr-no">{t("অর্ডার নম্বর")}</label><input id="tr-no" name="number" required inputMode="numeric" className="input" placeholder="#1024" /></div>
        <div><label className="label" htmlFor="tr-ph">{t("যে মোবাইল নম্বরে অর্ডার করেছেন")}</label><input id="tr-ph" name="phone" required inputMode="tel" autoComplete="tel" className="input" placeholder="01XXXXXXXXX" /></div>
        <button disabled={pending} className="btn-primary w-full">{pending && <Loader2 size={16} className="animate-spin" />} {t("অর্ডার ট্র্যাক করুন")}</button>
        {r.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{r.error}</p>}
      </form>
      {o && (
        <section className="card mt-5 p-5" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">{t("অর্ডার")} #{o.number}</h2>
            <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${STATUS_COLOR[o.status]}`}>{t(STATUS_LABEL[o.status])}</span>
          </div>
          <p className="text-xs text-gray-500">{dateTime(o.createdAt)}</p>
          {at >= 0 && (
            <ol className="mt-5 grid grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s} className="relative text-center text-xs">
                  {i > 0 && <span className={`absolute right-1/2 top-3.5 h-0.5 w-full ${i <= at ? "bg-brand" : "bg-gray-200"}`} />}
                  <span className={`relative z-10 mx-auto flex h-7 w-7 items-center justify-center rounded-full ${i <= at ? "bg-brand text-white" : "bg-gray-200 text-gray-500"}`}>{i <= at ? <Check size={15} /> : t.n(i + 1)}</span>
                  <span className={`mt-1 block ${i === at ? "font-bold" : "text-gray-600"}`}>{t(STEP_LABEL[s])}</span>
                </li>
              ))}
            </ol>
          )}
          <dl className="mt-5 space-y-1.5 text-sm">
            {o.courier && <div className="flex justify-between gap-3"><dt>{t("কুরিয়ার")}</dt><dd>{o.courier}{o.tracking ? ` · ${o.tracking}` : ""}</dd></div>}
            <div className="flex justify-between gap-3"><dt>{t("সর্বমোট")}</dt><dd>{taka(o.total)}</dd></div>
            {o.due > 0 && <div className="flex justify-between gap-3 font-semibold"><dt>{t("পণ্য হাতে পেয়ে দেবেন")}</dt><dd>{taka(o.due)}</dd></div>}
          </dl>
          <ul className="mt-3 border-t border-gray-100 pt-3 text-sm text-gray-700">{o.items.map((i, k) => <li key={k}>{i.name} × {t.n(i.quantity)}</li>)}</ul>
        </section>
      )}
    </>
  );
}
