"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Monitor, Smartphone, Code2, MousePointerClick, Copy, Trash2, ImageUp, Loader2, Undo2 } from "lucide-react";
import { saveLandingHtml } from "@/app/actions/admin/landing";
import { uploadFiles } from "./MediaInput";
import { LANDING_SECTIONS, landingFontCss } from "@/lib/landing-sections";

// এডিটরে থাকা অবস্থায় ল্যান্ডিং-এর স্ক্রিপ্ট বন্ধ রাখা হয়, সেভের সময় আবার আগের মতো করা হয়
const OFF = 'type="text/lp-off" data-lp-off="1"';
const disableScripts = (h: string) => h.replace(/<script\b/gi, `<script ${OFF}`);
const enableScripts = (h: string) => h.split(`<script ${OFF}`).join("<script").replace(/<script type="text\/lp-off" data-lp-off="1"/g, "<script");

const EDITOR_CSS = `
[data-lp-hover]{outline:2px dashed #14b8a6 !important;outline-offset:2px;cursor:text}
[data-lp-sel]{outline:2px solid #0f766e !important;outline-offset:2px}
img[data-lp-hover]{cursor:pointer}
`;

type Sel = { tag: string; src?: string; alt?: string; href?: string; color?: string; bg?: string };

/**
 * Elementor-এর মতো ভিজুয়াল এডিটর:
 * লেখায় ক্লিক করে সরাসরি টাইপ করুন, ছবিতে ক্লিক করে বদলান, লিংক/রং বদলান, সেকশন কপি/ডিলিট করুন।
 */
export default function LandingEditor({ id, html, font }: { id: string; html: string; font?: string | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const selEl = useRef<HTMLElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"visual" | "code">("visual");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [code, setCode] = useState(html);
  const [srcDoc, setSrcDoc] = useState(() => disableScripts(html));
  const [sel, setSel] = useState<Sel | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  const [saving, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const history = useRef<string[]>([]);

  const doc = () => frame.current?.contentDocument || null;

  function serialize(): string {
    const d = doc();
    if (!d) return code;
    const clone = d.documentElement.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("[data-lp-editor]").forEach((n) => n.remove());
    clone.querySelectorAll("[data-lp-hover],[data-lp-sel]").forEach((n) => { n.removeAttribute("data-lp-hover"); n.removeAttribute("data-lp-sel"); });
    clone.querySelectorAll("[contenteditable]").forEach((n) => n.removeAttribute("contenteditable"));
    clone.querySelector("body")?.removeAttribute("spellcheck");
    return enableScripts("<!DOCTYPE html>\n" + clone.outerHTML);
  }

  function snapshot() {
    history.current.push(serialize());
    if (history.current.length > 30) history.current.shift();
  }

  function select(el: HTMLElement | null) {
    const d = doc();
    d?.querySelectorAll("[data-lp-sel]").forEach((n) => n.removeAttribute("data-lp-sel"));
    selEl.current = el;
    if (!el || !d) return setSel(null);
    el.setAttribute("data-lp-sel", "");
    const cs = d.defaultView!.getComputedStyle(el);
    const a = el.closest("a");
    setSel({
      tag: el.tagName.toLowerCase(),
      src: el instanceof HTMLImageElement ? el.getAttribute("src") || "" : undefined,
      alt: el instanceof HTMLImageElement ? el.alt : undefined,
      href: a?.getAttribute("href") ?? undefined,
      color: rgbToHex(cs.color),
      bg: rgbToHex(cs.backgroundColor),
    });
  }

  function onLoad() {
    const d = doc();
    if (!d) return;
    const st = d.createElement("style");
    st.setAttribute("data-lp-editor", "");
    st.textContent = EDITOR_CSS;
    d.head.appendChild(st);
    // বাছাই করা বাংলা ফন্টের প্রিভিউ (সেভের সময় বাদ যায়)
    const fontCss = landingFontCss(font, "body");
    if (fontCss) {
      const wrap = d.createElement("div");
      wrap.innerHTML = fontCss;
      wrap.querySelectorAll("link,style").forEach((n) => { n.setAttribute("data-lp-editor", ""); d.head.appendChild(n); });
    }
    d.body.contentEditable = "true";
    d.body.spellcheck = false;
    d.addEventListener("mouseover", (e) => {
      d.querySelectorAll("[data-lp-hover]").forEach((n) => n.removeAttribute("data-lp-hover"));
      const t = e.target as HTMLElement;
      if (t && t !== d.body && t !== d.documentElement) t.setAttribute?.("data-lp-hover", "");
    });
    d.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t === d.body || t === d.documentElement) return;
      if (t.closest("a")) e.preventDefault();
      if (t !== selEl.current) snapshot();
      select(t);
    });
    d.addEventListener("input", () => setDirty(true));
    d.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); } });
  }

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function save() {
    const out = mode === "code" ? code : serialize();
    start(async () => {
      const r = await saveLandingHtml(id, out);
      if (r.error) setMsg(r.error);
      else { setMsg("✓ সেভ হয়েছে"); setDirty(false); setCode(out); setTimeout(() => setMsg(""), 2500); }
    });
  }

  function switchMode(m: "visual" | "code") {
    if (m === mode) return;
    if (m === "code") setCode(serialize());
    else { setSrcDoc(disableScripts(code)); setSel(null); }
    setMode(m);
  }

  function mutate(fn: (el: HTMLElement) => void) {
    const el = selEl.current;
    if (!el) return;
    snapshot();
    fn(el);
    setDirty(true);
    select(el.isConnected ? el : null);
  }

  function undo() {
    const prev = history.current.pop();
    if (!prev) return;
    setSrcDoc(disableScripts(prev));
    setSel(null);
    setDirty(true);
  }

  async function replaceImage(files: FileList) {
    setUploading(true);
    try {
      const [url] = await uploadFiles(files);
      mutate((el) => {
        if (el instanceof HTMLImageElement) { el.src = url; el.removeAttribute("srcset"); }
        else el.style.backgroundImage = `url('${url}')`;
      });
    } catch (e) { setMsg((e as Error).message); }
    setUploading(false);
  }

  /** রেডি সেকশন যোগ — কিছু সিলেক্ট করা থাকলে তার সেকশনের পরে, না থাকলে পেজের শেষে */
  function addSection(sectionHtml: string) {
    const d = doc();
    if (!d) return;
    snapshot();
    const tpl = d.createElement("template");
    tpl.innerHTML = sectionHtml;
    let anchor: Element | null = selEl.current;
    while (anchor && anchor.parentElement && anchor.parentElement !== d.body) anchor = anchor.parentElement;
    const nodes = Array.from(tpl.content.childNodes);
    if (anchor && anchor.parentElement === d.body) anchor.after(...nodes);
    else d.body.append(...nodes);
    setDirty(true);
    const added = nodes.find((n): n is HTMLElement => n instanceof d.defaultView!.HTMLElement && n.tagName !== "STYLE");
    added?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (added) select(added);
  }

  const parentBlock = () => {
    const el = selEl.current;
    if (el?.parentElement && el.parentElement.tagName !== "BODY") select(el.parentElement);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-white p-0.5 text-sm">
            <button onClick={() => switchMode("visual")} className={`flex items-center gap-1 rounded px-3 py-1 ${mode === "visual" ? "bg-teal-700 text-white" : ""}`}><MousePointerClick size={14} /> ভিজুয়াল</button>
            <button onClick={() => switchMode("code")} className={`flex items-center gap-1 rounded px-3 py-1 ${mode === "code" ? "bg-teal-700 text-white" : ""}`}><Code2 size={14} /> HTML কোড</button>
          </div>
          {mode === "visual" && (
            <div className="flex rounded-lg border bg-white p-0.5">
              <button onClick={() => setDevice("desktop")} className={`rounded px-2 py-1 ${device === "desktop" ? "bg-gray-200" : ""}`} title="ডেস্কটপ"><Monitor size={16} /></button>
              <button onClick={() => setDevice("mobile")} className={`rounded px-2 py-1 ${device === "mobile" ? "bg-gray-200" : ""}`} title="মোবাইল"><Smartphone size={16} /></button>
            </div>
          )}
          {mode === "visual" && <button onClick={undo} className="btn-outline py-1 text-sm"><Undo2 size={14} /> আনডু</button>}
          <div className="flex-1" />
          {msg && <span className="text-sm text-teal-700">{msg}</span>}
          {dirty && !msg && <span className="text-xs text-amber-700">সেভ করা হয়নি</span>}
          <button onClick={save} disabled={saving} className="btn-primary py-1.5 text-sm">{saving && <Loader2 size={14} className="animate-spin" />} সেভ করুন</button>
        </div>
        {mode === "visual" ? (
          <div className="flex justify-center rounded-xl border bg-gray-200 p-2">
            <iframe ref={frame} srcDoc={srcDoc} onLoad={onLoad} title="landing editor"
              className="h-[75vh] rounded bg-white shadow" style={{ width: device === "mobile" ? 390 : "100%" }} />
          </div>
        ) : (
          <textarea value={code} onChange={(e) => { setCode(e.target.value); setDirty(true); }} spellCheck={false} className="input h-[75vh] font-mono text-xs" />
        )}
        <p className="mt-2 text-xs text-gray-500">নিচে চেকআউট ফর্ম নিজে থেকে যুক্ত হয় (এডিটরে দেখাবে না)। অর্ডার বাটনের লিংক <code>#order</code> দিলে ক্লিক করলে চেকআউটে যাবে।</p>
      </div>

      {mode === "visual" && (
        <aside className="card h-fit space-y-4 p-4 text-sm xl:sticky xl:top-20">
          {!sel ? (
            <div className="space-y-2 text-gray-600">
              <p className="font-semibold text-gray-900">কীভাবে এডিট করবেন</p>
              <p>• যেকোনো লেখায় ক্লিক করে সরাসরি টাইপ করুন।</p>
              <p>• ছবিতে ক্লিক করুন → ডান পাশে &quot;ছবি বদলান&quot;।</p>
              <p>• বাটন/লিংকে ক্লিক করে লিংক বদলান।</p>
              <p>• কোনো অংশ কপি বা মুছতে সেটাতে ক্লিক করে নিচের বাটন ব্যবহার করুন।</p>
              <p>• Ctrl+S চাপলেও সেভ হবে।</p>
              <SectionPicker onAdd={addSection} />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-xs">&lt;{sel.tag}&gt;</span>
                <button onClick={parentBlock} className="text-xs text-teal-700">বড় অংশ সিলেক্ট ↑</button>
              </div>

              <div>
                <button onClick={() => fileRef.current?.click()} className="btn-outline w-full text-sm" disabled={uploading}>
                  {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImageUp size={14} />} {sel.tag === "img" ? "ছবি বদলান" : "ব্যাকগ্রাউন্ড ছবি দিন"}
                </button>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { if (e.target.files?.length) replaceImage(e.target.files); e.target.value = ""; }} />
              </div>
              {sel.tag === "img" && (
                <div>
                  <label className="label">ছবির বিবরণ (alt)</label>
                  <input className="input" defaultValue={sel.alt} key={sel.src} onBlur={(e) => mutate((el) => el.setAttribute("alt", e.target.value))} />
                </div>
              )}
              {sel.href !== undefined && (
                <div>
                  <label className="label">লিংক</label>
                  <input className="input" defaultValue={sel.href} key={sel.href} onBlur={(e) => mutate((el) => el.closest("a")?.setAttribute("href", e.target.value))} />
                  <button onClick={() => mutate((el) => el.closest("a")?.setAttribute("href", "#order"))} className="mt-1 text-xs text-teal-700">চেকআউটে নেওয়ার লিংক (#order) দিন</button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label">লেখার রং</label><input type="color" value={sel.color || "#000000"} onChange={(e) => mutate((el) => (el.style.color = e.target.value))} className="h-9 w-full rounded border" /></div>
                <div><label className="label">ব্যাকগ্রাউন্ড</label><input type="color" value={sel.bg || "#ffffff"} onChange={(e) => mutate((el) => (el.style.backgroundColor = e.target.value))} className="h-9 w-full rounded border" /></div>
              </div>
              <div>
                <label className="label">লেখার সাইজ</label>
                <div className="flex gap-1">
                  {["14px", "16px", "20px", "24px", "32px", "40px"].map((s) => (
                    <button key={s} onClick={() => mutate((el) => (el.style.fontSize = s))} className="flex-1 rounded border py-1 text-xs hover:bg-gray-100">{parseInt(s)}</button>
                  ))}
                </div>
              </div>
              <SectionPicker onAdd={addSection} after />
              <div className="grid grid-cols-2 gap-2 border-t pt-3">
                <button onClick={() => mutate((el) => el.after(el.cloneNode(true)))} className="btn-outline py-1.5 text-sm"><Copy size={14} /> কপি</button>
                <button onClick={() => mutate((el) => el.remove())} className="btn-outline py-1.5 text-sm text-red-600"><Trash2 size={14} /> মুছুন</button>
              </div>
            </>
          )}
        </aside>
      )}
    </div>
  );
}

function SectionPicker({ onAdd, after }: { onAdd: (html: string) => void; after?: boolean }) {
  return (
    <div className="border-t pt-3">
      <p className="mb-2 font-semibold text-gray-900">রেডি সেকশন যোগ করুন{after ? " (এই অংশের পরে)" : ""}</p>
      <div className="grid grid-cols-2 gap-1.5">
        {LANDING_SECTIONS.map((s) => (
          <button key={s.key} type="button" onClick={() => onAdd(s.html)} className="rounded border px-2 py-1.5 text-xs hover:border-teal-600 hover:bg-teal-50">+ {s.name}</button>
        ))}
      </div>
    </div>
  );
}

function rgbToHex(rgb: string) {
  const m = rgb.match(/\d+/g);
  if (!m || (m.length === 4 && m[3] === "0")) return undefined;
  return "#" + m.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("");
}
