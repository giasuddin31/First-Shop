"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setOrderStatus } from "@/app/actions/admin/orders";
import { STATUS_LABEL, STATUS_COLOR } from "@/lib/format";

export default function StatusSelect({ id, status, disabled }: { id: string; status: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <select
      disabled={disabled || pending}
      value={status}
      onChange={(e) => {
        const fd = new FormData();
        fd.set("id", id);
        fd.set("status", e.target.value);
        start(async () => { await setOrderStatus(fd); router.refresh(); });
      }}
      className={`rounded px-2 py-1 text-xs font-semibold ${STATUS_COLOR[status]} ${pending ? "opacity-50" : ""}`}
    >
      {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
}
