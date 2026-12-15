"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateLocation } from "@/app/actions/admin/commerce";

export default function LocationRow({ l, zones }: { l: { id: string; name: string; active: boolean; zoneId: string }; zones: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const send = (patch: { zoneId?: string; active?: boolean; del?: boolean }) => {
    const fd = new FormData();
    fd.set("id", l.id);
    fd.set("zoneId", patch.zoneId ?? l.zoneId);
    if (patch.active ?? l.active) fd.set("active", "on");
    if (patch.del) fd.set("delete", "1");
    start(async () => { await updateLocation(fd); router.refresh(); });
  };
  return (
    <div className={`flex items-center gap-2 rounded border px-2 py-1 text-sm ${pending ? "opacity-50" : ""}`}>
      <input type="checkbox" checked={l.active} onChange={(e) => send({ active: e.target.checked })} title="চালু/বন্ধ" />
      <span className={`flex-1 ${l.active ? "" : "text-gray-400 line-through"}`}>{l.name}</span>
      <select value={l.zoneId} onChange={(e) => send({ zoneId: e.target.value })} className="max-w-32 rounded border px-1 text-xs">
        {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
      </select>
      <button onClick={() => send({ del: true })} className="text-xs text-red-600" title="মুছুন">✕</button>
    </div>
  );
}
