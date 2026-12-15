"use client";
import { useActionState } from "react";
import { Lock } from "lucide-react";
import { loginAction, verifyCodeAction, type LoginState } from "@/app/actions/auth";

export default function LoginForm() {
  const [state, login, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  const [codeState, verify, verifying] = useActionState<LoginState, FormData>(verifyCodeAction, undefined);
  const needCode = state?.needCode || codeState?.needCode;
  return (
    <div className="card w-full max-w-sm p-6 shadow-sm">
      <div className="mb-6 text-center">
        <Lock className="mx-auto mb-2 text-teal-700" />
        <h1 className="text-xl font-bold">অ্যাডমিন প্যানেল</h1>
      </div>
      {!needCode ? (
        <form action={login} className="space-y-4">
          <div><label className="label">ইমেইল</label><input name="email" type="email" required className="input" autoComplete="username" /></div>
          <div><label className="label">পাসওয়ার্ড</label><input name="password" type="password" required className="input" autoComplete="current-password" /></div>
          {state?.error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
          <button disabled={pending} className="btn-primary w-full bg-teal-700">{pending ? "অপেক্ষা করুন..." : "লগইন"}</button>
        </form>
      ) : (
        <form action={verify} className="space-y-4">
          <p className="text-sm text-gray-600">Google Authenticator অ্যাপের ৬ ডিজিটের কোড দিন</p>
          <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className="input text-center text-2xl tracking-widest" autoFocus />
          {codeState?.error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{codeState.error}</p>}
          <button disabled={verifying} className="btn-primary w-full bg-teal-700">যাচাই করুন</button>
        </form>
      )}
    </div>
  );
}
