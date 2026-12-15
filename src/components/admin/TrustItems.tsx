"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";

export default function TrustItems({ name, defaultValue }: { name: string; defaultValue: { title: string; text: string }[] }) {
  const [list, setList] = useState(defaultValue);
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={JSON.stringify(list.filter((x) => x.title))} />
      {list.map((t, i) => (
        <div key={i} className="flex gap-2">
          <input value={t.title} onChange={(e) => setList(list.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} className="input max-w-56" placeholder="শিরোনাম" />
          <input value={t.text} onChange={(e) => setList(list.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} className="input" placeholder="বিবরণ" />
          <button type="button" onClick={() => setList(list.filter((_, k) => k !== i))} className="text-red-600"><Trash2 size={16} /></button>
        </div>
      ))}
      {list.length < 8 && <button type="button" onClick={() => setList([...list, { title: "", text: "" }])} className="btn-outline py-1 text-sm">+ পয়েন্ট যোগ</button>}
    </div>
  );
}
