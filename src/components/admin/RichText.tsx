"use client";
import { useEffect, useRef, useState } from "react";
import { Bold, Italic, Heading2, List, ListOrdered, Link2, Image as Img, Code, Undo2 } from "lucide-react";
import { uploadFiles } from "./MediaInput";

function Btn({ on, children, title }: { on: () => void; children: React.ReactNode; title: string }) {
  return <button type="button" title={title} onMouseDown={(e) => { e.preventDefault(); on(); }} className="rounded p-1.5 hover:bg-gray-200">{children}</button>;
}

/** সহজ টেক্সট এডিটর (Word-এর মতো) — HTML হিসেবে সেভ হয় */
export default function RichText({ name, defaultValue, minHeight = 220 }: { name: string; defaultValue?: string | null; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [html, setHtml] = useState(defaultValue || "");
  const [source, setSource] = useState(false);

  useEffect(() => {
    if (ref.current && !source) ref.current.innerHTML = html;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  const exec = (cmd: string, val?: string) => {
    ref.current?.focus();
    document.execCommand(cmd, false, val);
    setHtml(ref.current?.innerHTML || "");
  };

  return (
    <div className="rounded-lg border border-gray-300 bg-white">
      <input type="hidden" name={name} value={html} />
      <div className="flex flex-wrap gap-1 border-b border-gray-200 bg-gray-50 p-1">
        <Btn title="বোল্ড" on={() => exec("bold")}><Bold size={16} /></Btn>
        <Btn title="ইটালিক" on={() => exec("italic")}><Italic size={16} /></Btn>
        <Btn title="হেডিং" on={() => exec("formatBlock", "h2")}><Heading2 size={16} /></Btn>
        <Btn title="সাধারণ লেখা" on={() => exec("formatBlock", "p")}><span className="px-1 text-xs font-semibold">P</span></Btn>
        <Btn title="বুলেট লিস্ট" on={() => exec("insertUnorderedList")}><List size={16} /></Btn>
        <Btn title="নম্বর লিস্ট" on={() => exec("insertOrderedList")}><ListOrdered size={16} /></Btn>
        <Btn title="লিংক" on={() => { const u = prompt("লিংক (URL) দিন"); if (u) exec("createLink", u); }}><Link2 size={16} /></Btn>
        <Btn title="ছবি" on={() => fileRef.current?.click()}><Img size={16} /></Btn>
        <Btn title="আনডু" on={() => exec("undo")}><Undo2 size={16} /></Btn>
        <div className="flex-1" />
        <Btn title="HTML কোড" on={() => { if (!source && ref.current) setHtml(ref.current.innerHTML); setSource(!source); }}><Code size={16} /></Btn>
      </div>
      {source ? (
        <textarea className="w-full p-3 font-mono text-xs outline-none" style={{ minHeight }} value={html} onChange={(e) => setHtml(e.target.value)} />
      ) : (
        <div ref={ref} contentEditable suppressContentEditableWarning className="prose-content p-3 outline-none" style={{ minHeight }} onInput={(e) => setHtml((e.target as HTMLDivElement).innerHTML)} />
      )}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
        if (!e.target.files?.length) return;
        try { const [u] = await uploadFiles(e.target.files); exec("insertImage", u); } catch (x) { alert((x as Error).message); }
        e.target.value = "";
      }} />
    </div>
  );
}
