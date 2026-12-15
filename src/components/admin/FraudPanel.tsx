"use client";
import { useEffect, useState, useTransition } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { runFraudCheck } from "@/app/actions/admin/courier";
import type { FraudResult } from "@/lib/couriers";

const pct = (n?: number | null) => (n == null ? "—" : `${n}%`);

/** কুরিয়ার ফ্রড চেক — কাস্টমার আগে কতবার পার্সেল নিয়েছে/ফেরত দিয়েছে */
export default function FraudPanel({ phone, auto }: { phone: string; auto: boolean }) {
  const [res, setRes] = useState<FraudResult[] | null>(null);
  const [pending, start] = useTransition();
  const run = (force: boolean) => start(async () => setRes(await runFraudCheck(phone, force)));
  useEffect(() => {
    if (auto) run(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, auto]);
  return (
    <div className="mt-3 border-t pt-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-medium">কুরিয়ার রেকর্ড</span>
        <button onClick={() => run(!!res)} disabled={pending} className="flex items-center gap-1 text-xs text-teal-700">
          {pending ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} {res ? "আবার চেক" : "চেক করুন"}
        </button>
      </div>
      {res?.length === 0 && <p className="text-xs text-gray-500">সেটিংস &gt; কুরিয়ারে Steadfast বা Pathao চালু করলে এখানে কাস্টমারের ডেলিভারি রেকর্ড দেখাবে।</p>}
      {res?.map((r) => (
        <div key={r.provider} className="mb-2 rounded bg-gray-50 p-2 text-xs">
          <div className="font-semibold">{r.provider}</div>
          {r.error ? <div className="text-red-600">{r.error}</div> : (
            <>
              {r.deliveryRatio != null && (
                <div className="my-1 h-2 overflow-hidden rounded bg-red-200">
                  <div className="h-full bg-green-600" style={{ width: `${Math.min(100, r.deliveryRatio)}%` }} />
                </div>
              )}
              <div className={r.deliveryRatio != null && r.deliveryRatio < 60 ? "font-semibold text-red-700" : ""}>ডেলিভারি সফল: {pct(r.deliveryRatio)}</div>
              {r.cancellationRatio != null && <div>ক্যান্সেল: {pct(r.cancellationRatio)}</div>}
              {r.returnRatio != null && <div>রিটার্ন: {pct(r.returnRatio)}</div>}
              {r.total != null && <div>মোট পার্সেল: {r.total}{r.delivered != null && `, ডেলিভারড: ${r.delivered}`}</div>}
              {r.volume && <div>অর্ডারের পরিমাণ: {r.volume}</div>}
              {!!r.reports && <div className="font-semibold text-red-700">অন্য মার্চেন্টদের রিপোর্ট: {r.reports}টি</div>}
              {r.level && <div>লেভেল: {r.level}</div>}
              <div className="text-gray-400">চেক: {new Date(r.checkedAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
