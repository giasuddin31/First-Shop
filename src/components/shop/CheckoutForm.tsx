"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Minus, Plus, Trash2, Loader2 } from "lucide-react";
import { getBumps, getQuote, placeOrder, saveAbandoned, type Bump } from "@/app/actions/checkout";
import type { AdvanceInfo, AdvanceMethod } from "@/lib/advance";
import { advanceAmount } from "@/lib/advance-amount";
import type { Quote } from "@/lib/pricing";
import { taka, normalizePhone } from "@/lib/format";
import { track } from "@/lib/track-client";
import { useT } from "./LangProvider";

export type CheckoutLine = {
  key: string;
  productId: string;
  name: string;
  image: string | null;
  price: number;
  colorId: string | null;
  colorName: string | null;
  sizeId: string | null;
  sizeName: string | null;
  quantity: number;
  upsellOf: string | null;
};
export type Location = { id: string; name: string; zone: string; charge: number };
/** online = অনলাইন পেমেন্ট (SSLCommerz) অপশন দেখাবে কি না — সার্ভার ঠিক করে */
export type CheckoutTexts = { title: string; buttonText: string; note: string; online?: boolean; onlineNote?: string; /** এই পেজে অগ্রিম ডেলিভারি চার্জ লাগলে */ advance?: AdvanceInfo | null };

type Props = {
  lines: CheckoutLine[];
  locations: Location[];
  texts: CheckoutTexts;
  onQty?: (key: string, q: number) => void;
  onRemove?: (key: string) => void;
  /** অর্ডার বাম্প (সাথে নেওয়ার অফার) যোগ */
  onAddBump?: (b: Bump) => void;
  onDone?: () => void;
  landingSlug?: string;
  hideItems?: boolean;
};

/** ফিক্সড গ্লোবাল চেকআউট — সাইট ও সব ল্যান্ডিং পেজে একই ফর্ম */
export default function CheckoutForm({ lines, locations, texts, onQty, onRemove, onAddBump, onDone, landingSlug, hideItems }: Props) {
  const router = useRouter();
  const t = useT();
  const [f, setF] = useState({ name: "", phone: "", address: "", locationId: "", notes: "", website: "" });
  const [payment, setPayment] = useState<"COD" | "ONLINE">("COD");
  const [advMethod, setAdvMethod] = useState<AdvanceMethod | "">(texts.advance?.methods.length === 1 ? texts.advance.methods[0].key : "");
  const [advTrx, setAdvTrx] = useState("");
  const [bumps, setBumps] = useState<Bump[]>([]);
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  // OTP: সার্ভার কোড পাঠালে কোড লেখার ঘর দেখায়
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [submitting, startSubmit] = useTransition();
  const initiated = useRef(false);

  const input = lines.map((l) => ({ productId: l.productId, colorId: l.colorId, sizeId: l.sizeId, quantity: l.quantity, upsellOf: l.upsellOf }));
  const inputKey = JSON.stringify(input);

  // সার্ভার থেকে সঠিক দাম/ডেলিভারি চার্জ/কুপন হিসাব
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      const q = await getQuote(JSON.parse(inputKey), f.locationId || null, appliedCoupon || null, t.lang);
      if (alive) setQuote(q);
    }, 150);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [inputKey, f.locationId, appliedCoupon, t.lang]);

  // কার্টের প্রোডাক্টগুলোর সাথে মানানসই অফার
  const idsKey = [...new Set(lines.map((l) => l.productId))].sort().join(",");
  const wantBumps = !!onAddBump;
  useEffect(() => {
    if (!wantBumps || !idsKey) return;
    let alive = true;
    getBumps(idsKey.split(","), t.lang).then((b) => { if (alive) setBumps(b); }).catch(() => {});
    return () => { alive = false; };
  }, [wantBumps, idsKey, t.lang]);
  const shownBumps = lines.length ? bumps.filter((b) => !lines.some((l) => l.productId === b.productId)) : [];

  useEffect(() => {
    if (initiated.current || !lines.length) return;
    initiated.current = true;
    track("InitiateCheckout", { items: lines.map((l) => ({ id: l.productId, name: l.name, price: l.price, quantity: l.quantity })) });
  }, [lines]);

  const loc = locations.find((l) => l.id === f.locationId);
  const localSubtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const subtotal = quote?.subtotal ?? localSubtotal;
  const delivery = quote?.deliveryCharge ?? loc?.charge ?? 0;
  const total = quote?.total ?? subtotal + delivery;

  // অগ্রিম: ক্যাশ অন ডেলিভারিতে, এই পেজে চালু থাকলে (অনলাইনে পুরো টাকা দিলে লাগে না)
  const cod = payment === "COD" || !texts.online;
  const adv = cod ? texts.advance : null;
  const advKnown = !!adv && (adv.fixed > 0 || !!quote?.location);
  const advDue = adv && advKnown ? advanceAmount(adv.fixed, { deliveryCharge: delivery, total }) : 0;
  const showAdv = !!adv && (!advKnown || advDue > 0);
  const advNumber = adv?.methods.find((m) => m.key === advMethod)?.number;

  function captureAbandoned() {
    if (!normalizePhone(f.phone) || !lines.length) return;
    saveAbandoned({ name: f.name, phone: f.phone, address: f.address, district: loc?.name, lines: input, total, source: landingSlug ? `landing:${landingSlug}` : "site" }).catch(() => {});
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!normalizePhone(f.phone)) return setError(t("সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)"));
    if (!f.locationId) return setError(t("জেলা/এলাকা সিলেক্ট করুন"));
    if (showAdv && !advMethod) return setError(t("অগ্রিম ডেলিভারি চার্জ কীভাবে দেবেন সেটা বাছাই করুন"));
    if (showAdv && advMethod !== "ONLINE" && !advTrx.trim()) return setError(t("টাকা পাঠিয়ে সঠিক TrxID লিখুন (SMS-এ আসা ৮-১২ অক্ষরের কোড)"));
    startSubmit(async () => {
      const r = await placeOrder(
        { ...f, coupon: appliedCoupon || undefined, lines: input, landingSlug, otp: otpStep && otp ? otp : undefined, payment: texts.online ? payment : "COD",
          advanceMethod: showAdv && advMethod ? advMethod : undefined, advanceTrx: showAdv && advMethod !== "ONLINE" ? advTrx : undefined },
        t.lang,
      );
      if (!r.ok) {
        if (r.otp) setOtpStep(true);
        return setError(r.error);
      }
      onDone?.();
      // অনলাইন পেমেন্ট: SSLCommerz-এর পেজে (bKash/Nagad/কার্ড), শেষে থ্যাংক-ইউ পেজে ফিরে আসবে
      if (r.payUrl) window.location.href = r.payUrl;
      else router.push(`/thank-you/${r.token}`);
    });
  }

  const zones = [...new Set(locations.map((l) => l.zone))];

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <div className="card p-5">
          <h2 className="mb-4 text-lg font-bold">{texts.title}</h2>
          <div className="space-y-4">
            <div>
              <label className="label">{t("আপনার নাম *")}</label>
              <input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onBlur={captureAbandoned} placeholder={t("পূর্ণ নাম")} autoComplete="name" />
            </div>
            <div>
              <label className="label">{t("মোবাইল নম্বর *")}</label>
              <input className="input" required inputMode="tel" value={f.phone} onChange={(e) => { setF({ ...f, phone: e.target.value }); if (otpStep) { setOtpStep(false); setOtp(""); } }} onBlur={captureAbandoned} placeholder="01XXXXXXXXX" autoComplete="tel" />
            </div>
            <div>
              <label className="label">{t("জেলা / এলাকা *")}</label>
              <select className="input" required value={f.locationId} onChange={(e) => setF({ ...f, locationId: e.target.value })} onBlur={captureAbandoned}>
                <option value="">{t("-- সিলেক্ট করুন --")}</option>
                {zones.map((z) => (
                  <optgroup key={z} label={`${z} (${t("ডেলিভারি")} ${taka(locations.find((l) => l.zone === z)!.charge)})`}>
                    {locations.filter((l) => l.zone === z).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className="label">{t("সম্পূর্ণ ঠিকানা *")}</label>
              <textarea className="input" required rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} onBlur={captureAbandoned} placeholder={t("বাসা/রোড, এলাকা, থানা")} autoComplete="street-address" />
            </div>
            <div>
              <label className="label">{t("নোট (ঐচ্ছিক)")}</label>
              <input className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder={t("বিশেষ কোনো নির্দেশনা থাকলে লিখুন")} />
            </div>
            {/* বটদের জন্য ফাঁদ — মানুষ এটা দেখবে না */}
            <input tabIndex={-1} autoComplete="off" className="hidden" aria-hidden name="website" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
          </div>
          <div className="mt-5 space-y-2 text-sm">
            <label className={`block cursor-pointer rounded-lg border p-3 ${payment === "COD" || !texts.online ? "border-brand bg-gray-50" : "border-gray-200"}`}>
              <div className="flex items-center gap-2 font-semibold"><input type="radio" name="payment" checked={payment === "COD" || !texts.online} onChange={() => setPayment("COD")} className="accent-[var(--brand)]" /> {t("ক্যাশ অন ডেলিভারি")}</div>
              <p className="mt-1 pl-6 text-gray-600">{texts.note}</p>
            </label>
            {texts.online && (
              <label className={`block cursor-pointer rounded-lg border p-3 ${payment === "ONLINE" ? "border-brand bg-gray-50" : "border-gray-200"}`}>
                <div className="flex items-center gap-2 font-semibold"><input type="radio" name="payment" checked={payment === "ONLINE"} onChange={() => setPayment("ONLINE")} className="accent-[var(--brand)]" /> {t("অনলাইন পেমেন্ট (bKash / Nagad / Rocket / কার্ড)")}</div>
                {texts.onlineNote && <p className="mt-1 pl-6 text-gray-600">{texts.onlineNote}</p>}
              </label>
            )}
          </div>
          {showAdv && (
            <div className="mt-4 rounded-lg border-2 border-accent/60 bg-accent/5 p-4 text-sm">
              <div className="font-bold">{advKnown ? t("অগ্রিম দিন: {amount}", { amount: taka(advDue) }) : t("অগ্রিম ডেলিভারি চার্জ (জেলা সিলেক্ট করলে টাকা দেখাবে)")}</div>
              <p className="mt-1 text-gray-600">{adv!.note}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {adv!.methods.map((m) => (
                  <label key={m.key} className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 bg-white px-3 py-2 font-semibold ${advMethod === m.key ? "border-brand" : "border-gray-200"}`}>
                    <input type="radio" name="advanceMethod" checked={advMethod === m.key} onChange={() => setAdvMethod(m.key)} className="accent-[var(--brand)]" />
                    {m.key === "BKASH" ? "bKash" : m.key === "NAGAD" ? "Nagad" : t("অনলাইনে (কার্ড / মোবাইল ব্যাংকিং)")}
                  </label>
                ))}
              </div>
              {advNumber && (
                <div className="mt-3 space-y-2">
                  <p className="flex flex-wrap items-center gap-2">
                    {t("এই নম্বরে টাকা পাঠান")}: <b className="text-base">{advNumber}</b>
                    <button type="button" onClick={() => navigator.clipboard?.writeText(advNumber).catch(() => {})} className="flex items-center gap-1 rounded border bg-white px-2 py-0.5 text-xs"><Copy size={12} /> {t("কপি")}</button>
                  </p>
                  <div>
                    <label className="label" htmlFor="adv-trx">{t("TrxID (টাকা পাঠানোর পর SMS-এ আসে) *")}</label>
                    <input id="adv-trx" className="input uppercase" value={advTrx} onChange={(e) => setAdvTrx(e.target.value)} placeholder="BLK7A9X2QT" autoComplete="off" maxLength={20} />
                  </div>
                </div>
              )}
              {advMethod === "ONLINE" && <p className="mt-3 text-gray-600">{t("অর্ডার করলে পেমেন্ট পেজ খুলবে, সেখানে শুধু অগ্রিমটুকু দেবেন।")}</p>}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-2">
        <div className="card sticky top-20 p-5">
          <h2 className="mb-4 text-lg font-bold">{t("অর্ডার সামারি")}</h2>
          {!hideItems && (
            <ul className="divide-y divide-gray-100">
              {lines.map((l, i) => {
                // কার্টের ক্রম আর হিসাবের ক্রম একই; না মিললে প্রোডাক্ট/কালার/সাইজ দিয়ে খোঁজা
                const ql = quote?.lines[i]?.productId === l.productId && quote.lines[i].isUpsell === !!l.upsellOf ? quote.lines[i]
                  : quote?.lines.find((x) => x.productId === l.productId && x.color === l.colorName && x.size === l.sizeName && x.isUpsell === !!l.upsellOf);
                return (
                  <li key={l.key} className="flex gap-3 py-3">
                    {l.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.image} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-sm font-medium">{ql?.name ?? l.name}</div>
                      <div className="text-xs text-gray-500">{(ql ? [ql.color, ql.size] : [l.colorName, l.sizeName]).filter(Boolean).join(" / ")}</div>
                      {ql?.offerNote && <div className="text-xs font-semibold text-red-600">🎁 {ql.offerNote}</div>}
                      <div className="mt-1 flex items-center gap-2">
                        {onQty && (
                          <div className="flex items-center rounded border border-gray-300">
                            <button type="button" onClick={() => onQty(l.key, l.quantity - 1)} className="p-1"><Minus size={14} /></button>
                            <span className="w-7 text-center text-sm">{l.quantity}</span>
                            <button type="button" onClick={() => onQty(l.key, l.quantity + 1)} className="p-1"><Plus size={14} /></button>
                          </div>
                        )}
                        {!onQty && <span className="text-sm">× {l.quantity}</span>}
                        {onRemove && <button type="button" onClick={() => onRemove(l.key)} className="text-gray-400 hover:text-red-600" aria-label={t("সরান")}><Trash2 size={16} /></button>}
                      </div>
                    </div>
                    <div className="text-right text-sm font-semibold">
                      {taka(ql?.lineTotal ?? l.price * l.quantity)}
                      {!!ql?.discount && <div className="text-xs font-normal text-gray-400 line-through">{taka(ql.unitPrice * ql.quantity)}</div>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {shownBumps.map((b) => (
            <label key={b.productId} className="mt-3 flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-accent bg-accent/5 p-3">
              <input type="checkbox" checked={false} onChange={() => onAddBump!(b)} className="h-5 w-5 shrink-0 accent-[var(--brand)]" />
              {b.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.image} alt="" className="h-12 w-12 shrink-0 rounded object-cover" />
              )}
              <span className="min-w-0 text-sm">
                <span className="block font-semibold">{t("হ্যাঁ, এটাও সাথে নিন")}: {b.name}</span>
                <span className="font-bold text-brand">{taka(b.price)}</span>{b.offer && <span className="ml-2 text-xs font-semibold text-red-600">🎁 {b.offer}</span>}
              </span>
            </label>
          ))}

          <div className="mt-3 flex gap-2">
            <input className="input py-1.5 text-sm" placeholder={t("কুপন কোড")} value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} />
            <button type="button" className="btn-outline py-1.5 text-sm" onClick={() => setAppliedCoupon(coupon.trim())}>{t("প্রয়োগ")}</button>
          </div>
          {appliedCoupon && quote?.couponError && <p className="mt-1 text-xs text-red-600">{quote.couponError}</p>}
          {quote?.coupon && <p className="mt-1 text-xs text-green-700">✓ {t("কুপন")} {quote.coupon.code} — {quote.coupon.note}</p>}

          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt>{t("সাবটোটাল")}</dt><dd>{taka(subtotal)}</dd></div>
            {!!quote?.discount && <div className="flex justify-between text-green-700"><dt>{t("ছাড়")}</dt><dd>-{taka(quote.discount)}</dd></div>}
            <div className="flex justify-between"><dt>{t("ডেলিভারি চার্জ")} {quote?.location ? `(${quote.location.zone})` : ""}</dt><dd>{f.locationId ? (delivery === 0 ? t("ফ্রি") : taka(delivery)) : t("জেলা সিলেক্ট করুন")}</dd></div>
            <div className="flex justify-between border-t border-gray-200 pt-2 text-lg font-bold"><dt>{t("সর্বমোট")}</dt><dd className="text-brand">{taka(total)}</dd></div>
            {showAdv && advDue > 0 && (
              <>
                <div className="flex justify-between font-semibold text-accent"><dt>{t("এখন অগ্রিম")}</dt><dd>{taka(advDue)}</dd></div>
                <div className="flex justify-between"><dt>{t("পণ্য হাতে পেয়ে দেবেন")}</dt><dd>{taka(total - advDue)}</dd></div>
              </>
            )}
            {(quote?.points ?? 0) > 0 && (
              <div className="flex justify-between rounded-lg bg-accent/10 px-3 py-2 font-semibold text-accent"><dt>🎁 {t("এই অর্ডারে পাবেন")}</dt><dd>{t("+{n} পয়েন্ট", { n: quote!.points })}</dd></div>
            )}
          </dl>

          {quote?.errors.map((e) => <p key={e} className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800">{e}</p>)}
          {otpStep && (
            <div className="mt-3 rounded-lg border border-brand/40 bg-brand/5 p-3">
              <label className="label">{t("মোবাইলে আসা কোড")}</label>
              <input className="input text-center text-xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="••••" autoFocus />
              <button type="button" className="mt-1 text-xs text-brand underline" onClick={() => { setOtp(""); setOtpStep(false); }}>{t("কোড আসেনি? আবার পাঠান")}</button>
            </div>
          )}
          {error && <p className={`mt-3 rounded-lg p-3 text-sm ${otpStep && !otp ? "bg-blue-50 text-blue-800" : "bg-red-50 text-red-700"}`}>{error}</p>}

          <button disabled={submitting || !lines.length} className="btn-accent mt-4 w-full py-3.5 text-lg">
            {submitting ? <Loader2 className="animate-spin" /> : null} {texts.buttonText} — {taka(total)}
          </button>
        </div>
      </div>
    </form>
  );
}
