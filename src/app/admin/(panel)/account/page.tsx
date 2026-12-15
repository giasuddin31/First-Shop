import QRCode from "qrcode";
import { generateURI } from "otplib";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import Flash, { PageHeader } from "@/components/admin/Flash";
import { SubmitButton } from "@/components/admin/ui";
import { changePassword, start2fa, enable2fa, disable2fa } from "@/app/actions/admin/users";

export const metadata = { title: "আমার অ্যাকাউন্ট" };

export default async function Account({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  let qr: string | null = null;
  if (sp.setup && u.totpSecret && !u.totpEnabled) {
    const g = await getSetting("general");
    qr = await QRCode.toDataURL(generateURI({ issuer: g.siteName, label: u.email, secret: u.totpSecret }));
  }
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="আমার অ্যাকাউন্ট" />
      <Flash sp={sp} />
      <form action={changePassword} className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold">পাসওয়ার্ড বদলান</h2>
        <input name="current" type="password" required placeholder="বর্তমান পাসওয়ার্ড" className="input" autoComplete="current-password" />
        <input name="password" type="password" required placeholder="নতুন পাসওয়ার্ড" className="input" autoComplete="new-password" />
        <input name="confirm" type="password" required placeholder="নতুন পাসওয়ার্ড আবার" className="input" autoComplete="new-password" />
        <p className="text-xs text-gray-500">কমপক্ষে ১০ অক্ষর, বড় হাতের অক্ষর, ছোট হাতের অক্ষর ও সংখ্যা।</p>
        <SubmitButton>পাসওয়ার্ড বদলান</SubmitButton>
      </form>
      <div className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold">দুই-ধাপের যাচাই (2FA)</h2>
        {u.totpEnabled ? (
          <form action={disable2fa} className="space-y-3">
            <p className="text-green-700">✓ 2FA চালু আছে। লগইনের সময় Google Authenticator-এর কোড লাগবে।</p>
            <input name="current" type="password" required placeholder="বন্ধ করতে পাসওয়ার্ড দিন" className="input" />
            <SubmitButton className="btn-outline text-sm text-red-600">2FA বন্ধ করুন</SubmitButton>
          </form>
        ) : qr ? (
          <form action={enable2fa} className="space-y-3">
            <ol className="list-decimal pl-5 text-sm text-gray-700">
              <li>ফোনে Google Authenticator বা Microsoft Authenticator অ্যাপ ইনস্টল করুন।</li>
              <li>অ্যাপ থেকে নিচের QR কোড স্ক্যান করুন।</li>
              <li>অ্যাপে দেখানো ৬ ডিজিটের কোড নিচে দিয়ে চালু করুন।</li>
            </ol>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="2FA QR" className="h-48 w-48" />
            <p className="text-xs text-gray-500">QR স্ক্যান না হলে এই কোড লিখুন: <code className="break-all">{u.totpSecret}</code></p>
            <input name="code" inputMode="numeric" maxLength={6} required placeholder="৬ ডিজিটের কোড" className="input max-w-48 text-center tracking-widest" />
            <SubmitButton>2FA চালু করুন</SubmitButton>
          </form>
        ) : (
          <form action={start2fa} className="space-y-3">
            <p className="text-sm text-gray-600">পাসওয়ার্ড চুরি হলেও আপনার ফোন ছাড়া কেউ লগইন করতে পারবে না। মালিকের অ্যাকাউন্টে অবশ্যই চালু রাখুন।</p>
            <SubmitButton>2FA সেটআপ শুরু করুন</SubmitButton>
          </form>
        )}
      </div>
    </div>
  );
}
