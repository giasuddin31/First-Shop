"use client";
import { useState, useTransition } from "react";
import { GripVertical, ArrowUp, ArrowDown, ChevronsUp, ChevronsDown, Loader2 } from "lucide-react";

type Item = { id: string; label: React.ReactNode; image?: string | null; extra?: React.ReactNode };

/** টেনে (drag) বা তীর চেপে ক্রম বদলান, তারপর "ক্রম সেভ" */
export default function SortableList({ items, onSave }: { items: Item[]; onSave: (ids: string[]) => Promise<void> }) {
  const [list, setList] = useState(items);
  const [drag, setDrag] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const update = (n: Item[]) => { setList(n); setDirty(true); setSaved(false); };
  const mv = (i: number, j: number) => {
    if (j < 0 || j >= list.length || i === j) return;
    const n = [...list];
    const [x] = n.splice(i, 1);
    n.splice(j, 0, x);
    update(n);
  };
  return (
    <div>
      <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
        {list.map((it, i) => (
          <li key={it.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => { e.preventDefault(); if (drag !== null && drag !== i) { mv(drag, i); setDrag(i); } }} onDragEnd={() => setDrag(null)}
            className={`flex items-center gap-3 p-2 ${drag === i ? "bg-teal-50" : ""}`}>
            <GripVertical size={18} className="cursor-grab text-gray-400" />
            <span className="w-7 text-center text-xs text-gray-500">{i + 1}</span>
            {it.image !== undefined && (it.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={it.image} alt="" className="h-10 w-10 rounded object-cover" />
            ) : <span className="h-10 w-10 rounded bg-gray-100" />)}
            <div className="min-w-0 flex-1">{it.label}</div>
            {it.extra}
            <div className="flex gap-1 text-gray-500">
              <button type="button" title="সবার উপরে" onClick={() => mv(i, 0)}><ChevronsUp size={16} /></button>
              <button type="button" title="উপরে" onClick={() => mv(i, i - 1)}><ArrowUp size={16} /></button>
              <button type="button" title="নিচে" onClick={() => mv(i, i + 1)}><ArrowDown size={16} /></button>
              <button type="button" title="সবার নিচে" onClick={() => mv(i, list.length - 1)}><ChevronsDown size={16} /></button>
            </div>
          </li>
        ))}
        {!list.length && <li className="p-6 text-center text-sm text-gray-500">কিছু নেই</li>}
      </ul>
      {list.length > 1 && (
        <button type="button" disabled={!dirty || saving} onClick={() => start(async () => { await onSave(list.map((x) => x.id)); setDirty(false); setSaved(true); })} className="btn-primary mt-3 text-sm">
          {saving && <Loader2 size={14} className="animate-spin" />} {saved ? "✓ ক্রম সেভ হয়েছে" : "ক্রম সেভ করুন"}
        </button>
      )}
    </div>
  );
}
