"use client";
import { useActionState, useState } from "react";
import { customerLogin, customerSetPassword, deleteMyAccount, type AccountState } from "@/app/actions/account";
import { useT } from "./LangProvider";

function Err({ s }: { s: AccountState }) {
  const t = useT();
  return s?.error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{t(s.error)}</p> : null;
}

export function LoginForm() {
  const [state, action, pending] = useActionState(customerLogin, undefined);
  const t = useT();
  return (
    <form action={action} className="space-y-3">
      <div><label className="label" htmlFor="l-phone">{t("মোবাইল নম্বর")}</label><input id="l-phone" key={`p${state?.phone}`} defaultValue={state?.phone} name="phone" inputMode="tel" autoComplete="tel" required placeholder="01XXXXXXXXX" className="input" /></div>
      <div><label className="label" htmlFor="l-pw">{t("পাসওয়ার্ড")}</label><input id="l-pw" name="password" type="password" autoComplete="current-password" required className="input" /></div>
      <Err s={state} />
      <button disabled={pending} className="btn-primary w-full py-3">{(pending ? t("অপেক্ষা করুন...") : t("লগইন"))}</button>
    </form>
  );
}

/** token থাকলে (ধন্যবাদ পেজ থেকে) শুধু পাসওয়ার্ড; না থাকলে মোবাইল + অর্ডার নম্বর */
export function SetPasswordForm({ token }: { token?: string }) {
  const [state, action, pending] = useActionState(customerSetPassword, undefined);
  const [show, setShow] = useState(false);
  const t = useT();
  return (
    <form action={action} className="space-y-3">
      {token ? (
        <input type="hidden" name="token" value={token} />
      ) : (
        <>
          <div><label className="label" htmlFor="s-phone">{t("অর্ডারের সময় দেওয়া মোবাইল নম্বর")}</label><input id="s-phone" key={`p${state?.phone}`} defaultValue={state?.phone} name="phone" inputMode="tel" required placeholder="01XXXXXXXXX" className="input" /></div>
          <div><label className="label" htmlFor="s-num">{t("যেকোনো একটা অর্ডার নম্বর")}</label><input id="s-num" key={`n${state?.orderNumber}`} defaultValue={state?.orderNumber} name="orderNumber" inputMode="numeric" required placeholder={t("যেমন 12")} className="input" />
            <p className="mt-1 text-xs text-gray-500">{t("অর্ডার করার পর ধন্যবাদ পেজে ও আমাদের কল/মেসেজে অর্ডার নম্বর পাবেন।")}</p></div>
        </>
      )}
      <div><label className="label" htmlFor="s-pw">{t("নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)")}</label><input id="s-pw" name="password" type={show ? "text" : "password"} autoComplete="new-password" required minLength={6} className="input" /></div>
      <div><label className="label" htmlFor="s-pw2">{t("আবার পাসওয়ার্ড")}</label><input id="s-pw2" name="password2" type={show ? "text" : "password"} autoComplete="new-password" required minLength={6} className="input" /></div>
      <label className="flex items-center gap-2 text-sm text-gray-600"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {t("পাসওয়ার্ড দেখাও")}</label>
      <Err s={state} />
      <button disabled={pending} className="btn-accent w-full py-3">{(pending ? t("অপেক্ষা করুন...") : t("অ্যাকাউন্ট চালু করুন"))}</button>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteMyAccount, undefined);
  const t = useT();
  return (
    <form action={action} className="space-y-3">
      <div><label className="label" htmlFor="d-pw">{t("নিশ্চিত করতে পাসওয়ার্ড দিন")}</label><input id="d-pw" name="password" type="password" autoComplete="current-password" required className="input" /></div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-1" /> {t("আমি বুঝেছি, মুছে ফেললে পয়েন্ট ও গিফট আর ফেরত পাওয়া যাবে না।")}</label>
      <Err s={state} />
      <button disabled={pending} className="btn-danger w-full py-3">{pending ? t("অপেক্ষা করুন...") : t("অ্যাকাউন্ট মুছে ফেলুন")}</button>
    </form>
  );
}
