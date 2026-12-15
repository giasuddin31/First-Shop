"use client";
import { useState } from "react";
import { taka } from "@/lib/format";

/** দিনভিত্তিক বিক্রির বার চার্ট (একটি সিরিজ, হোভার করলে বিস্তারিত) */
export default function RevenueChart({ days }: { days: { date: string; revenue: number; orders: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...days.map((d) => d.revenue));
  const nice = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / nice) * nice;
  const ticks = [0, top / 2, top];
  const h = days[hover ?? -1];
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-gray-600">{h ? `${h.date}: ${taka(h.revenue)} · ${h.orders}টি অর্ডার` : "বারের উপর মাউস রাখুন"}</span>
        <button onClick={() => setTable(!table)} className="text-teal-700">{table ? "চার্ট দেখুন" : "টেবিল দেখুন"}</button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm"><tbody>
            {days.map((d) => <tr key={d.date} className="border-b border-gray-100"><td className="py-1">{d.date}</td><td className="text-right">{d.orders}টি</td><td className="text-right">{taka(d.revenue)}</td></tr>)}
          </tbody></table>
        </div>
      ) : (
        <div className="flex h-56 gap-2">
          <div className="flex flex-col justify-between pb-5 text-right text-[11px] text-gray-500">
            {[...ticks].reverse().map((t) => <span key={t}>{t >= 1000 ? `${t / 1000}k` : t}</span>)}
          </div>
          <div className="relative flex-1">
            <div className="absolute inset-x-0 top-0 bottom-5 flex flex-col justify-between">
              {ticks.map((t) => <div key={t} className="border-t border-gray-100" />)}
            </div>
            <div className="absolute inset-x-0 top-0 bottom-5 flex items-end gap-[2px]">
              {days.map((d, i) => (
                <div key={d.date} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <div className={`w-full rounded-t-[4px] ${hover === i ? "bg-teal-900" : "bg-teal-700"}`} style={{ height: `${(d.revenue / top) * 100}%`, minHeight: d.revenue ? 2 : 0 }} />
                </div>
              ))}
            </div>
            <div className="absolute inset-x-0 bottom-0 flex justify-between text-[11px] text-gray-500">
              <span>{days[0]?.date.slice(5)}</span><span>{days[days.length - 1]?.date.slice(5)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
