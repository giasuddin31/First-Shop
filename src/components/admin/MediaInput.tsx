"use client";
import { useRef, useState } from "react";
import { Upload, X, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";

async function upload(files: FileList | File[]): Promise<string[]> {
  const fd = new FormData();
  for (const f of Array.from(files)) fd.append("file", f);
  const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "আপলোড ব্যর্থ");
  return j.urls;
}
export { upload as uploadFiles };

/** একটি ছবি/ভিডিও — আপলোড বা লিংক পেস্ট। ভ্যালু hidden input-এ যায় */
export function SingleMedia({ name, defaultValue, accept = "image/*", label, onChange }: { name?: string; defaultValue?: string | null; accept?: string; label?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useState(defaultValue || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const set = (x: string) => { setV(x); onChange?.(x); };
  const isVideo = /\.(mp4|webm)$/i.test(v);
  return (
    <div>
      {label && <label className="label">{label}</label>}
      {name && <input type="hidden" name={name} value={v} />}
      <div className="flex items-center gap-3">
        {v && (isVideo ? <video src={v} className="h-16 w-24 rounded bg-black" /> : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v} alt="" className="h-16 w-16 rounded border object-cover" />
        ))}
        <button type="button" className="btn-outline py-1.5 text-sm" onClick={() => ref.current?.click()} disabled={busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} আপলোড
        </button>
        {v && <button type="button" className="text-sm text-red-600" onClick={() => set("")}>সরান</button>}
        <input ref={ref} type="file" accept={accept} hidden onChange={async (e) => {
          if (!e.target.files?.length) return;
          setBusy(true); setErr("");
          try { set((await upload(e.target.files))[0]); } catch (x) { setErr((x as Error).message); }
          setBusy(false); e.target.value = "";
        }} />
      </div>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}

/** একাধিক ছবি — ক্রম বদলানো যায়; JSON array হিসেবে hidden input-এ যায় */
export function MultiImages({ name, defaultValue }: { name: string; defaultValue: string[] }) {
  const [list, setList] = useState<string[]>(defaultValue);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const n = [...list];
    [n[i], n[j]] = [n[j], n[i]];
    setList(n);
  };
  return (
    <div>
      <input type="hidden" name={name} value={JSON.stringify(list)} />
      <div className="flex flex-wrap gap-3">
        {list.map((u, i) => (
          <div key={u + i} className="relative w-24">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-24 w-24 rounded-lg border object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded bg-teal-700 px-1 text-[10px] text-white">প্রধান</span>}
            <button type="button" onClick={() => setList(list.filter((_, k) => k !== i))} className="absolute right-1 top-1 rounded-full bg-white p-0.5 shadow"><X size={12} /></button>
            <div className="mt-1 flex justify-center gap-2">
              <button type="button" onClick={() => move(i, -1)}><ArrowLeft size={14} /></button>
              <button type="button" onClick={() => move(i, 1)}><ArrowRight size={14} /></button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-xs text-gray-500">
          {busy ? <Loader2 className="animate-spin" /> : <Upload />} ছবি যোগ
        </button>
      </div>
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={async (e) => {
        if (!e.target.files?.length) return;
        setBusy(true); setErr("");
        try { const urls = await upload(e.target.files); setList((l) => [...l, ...urls]); } catch (x) { setErr((x as Error).message); }
        setBusy(false); e.target.value = "";
      }} />
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
      <p className="mt-1 text-xs text-gray-500">প্রথম ছবিটি প্রধান ছবি হিসেবে দেখাবে। তীর দিয়ে ক্রম বদলান।</p>
    </div>
  );
}
