"use client";
import { useActionState, useState } from "react";
import { customerLogin, customerSetPassword, type AccountState } from "@/app/actions/account";

const Err = ({ s }: { s: AccountState }) => (s?.error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{s.error}</p> : null);

export function LoginForm() {
  const [state, action, pending] = useActionState(customerLogin, undefined);
  return (
    <form action={action} className="space-y-3">
      <div><label className="label" htmlFor="l-phone">মোবাইল নম্বর</label><input id="l-phone" key={`p${state?.phone}`} defaultValue={state?.phone} name="phone" inputMode="tel" autoComplete="tel" required placeholder="01XXXXXXXXX" className="input" /></div>
      <div><label className="label" htmlFor="l-pw">পাসওয়ার্ড</label><input id="l-pw" name="password" type="password" autoComplete="current-password" required className="input" /></div>
      <Err s={state} />
      <button disabled={pending} className="btn-primary w-full py-3">{pending ? "অপেক্ষা করুন..." : "লগইন"}</button>
    </form>
  );
}

/** token থাকলে (ধন্যবাদ পেজ থেকে) শুধু পাসওয়ার্ড; না থাকলে মোবাইল + অর্ডার নম্বর */
export function SetPasswordForm({ token }: { token?: string }) {
  const [state, action, pending] = useActionState(customerSetPassword, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-3">
      {token ? (
        <input type="hidden" name="token" value={token} />
      ) : (
        <>
          <div><label className="label" htmlFor="s-phone">অর্ডারের সময় দেওয়া মোবাইল নম্বর</label><input id="s-phone" key={`p${state?.phone}`} defaultValue={state?.phone} name="phone" inputMode="tel" required placeholder="01XXXXXXXXX" className="input" /></div>
          <div><label className="label" htmlFor="s-num">যেকোনো একটা অর্ডার নম্বর</label><input id="s-num" key={`n${state?.orderNumber}`} defaultValue={state?.orderNumber} name="orderNumber" inputMode="numeric" required placeholder="যেমন 12" className="input" />
            <p className="mt-1 text-xs text-gray-500">অর্ডার করার পর ধন্যবাদ পেজে ও আমাদের কল/মেসেজে অর্ডার নম্বর পাবেন।</p></div>
        </>
      )}
      <div><label className="label" htmlFor="s-pw">নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label><input id="s-pw" name="password" type={show ? "text" : "password"} autoComplete="new-password" required minLength={6} className="input" /></div>
      <div><label className="label" htmlFor="s-pw2">আবার পাসওয়ার্ড</label><input id="s-pw2" name="password2" type={show ? "text" : "password"} autoComplete="new-password" required minLength={6} className="input" /></div>
      <label className="flex items-center gap-2 text-sm text-gray-600"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> পাসওয়ার্ড দেখাও</label>
      <Err s={state} />
      <button disabled={pending} className="btn-accent w-full py-3">{pending ? "অপেক্ষা করুন..." : "অ্যাকাউন্ট চালু করুন"}</button>
    </form>
  );
}
