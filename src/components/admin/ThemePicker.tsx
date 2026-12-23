"use client";
import { useState } from "react";
import { Check, Monitor, Smartphone } from "lucide-react";
import { CLASSIC, SITE_THEMES, type SiteTheme } from "@/lib/site-themes";
import { saveSettingsForm } from "@/app/actions/admin/settings";
import { SubmitButton } from "./ui";

type Look = Omit<SiteTheme, "id" | "name">;

/** কার্ডের ভেতরে হেডার-ফুটারের ছোট নমুনা */
function Mini({ c }: { c: Look }) {
  const line = (w: number, color: string) => <span className="block h-1 rounded-full" style={{ width: w, background: color }} />;
  return (
    <span aria-hidden className="block overflow-hidden rounded-md border border-gray-200">
      <span className="block h-2" style={{ background: c.bar }} />
      <span className="flex h-7 items-center justify-between px-2" style={{ background: c.header }}>
        {line(28, c.headerText)}<span className="h-3 w-8 rounded-sm" style={{ background: c.button }} />
      </span>
      <span className="flex h-4 items-center gap-1.5 px-2" style={{ background: c.nav }}>{line(14, c.navText)}{line(14, c.navText)}{line(14, c.navText)}</span>
      <span className="block h-9 bg-white p-1"><span className="flex h-full w-1/4 flex-col justify-center gap-1 rounded-sm border border-gray-200 px-1" style={{ background: c.header }}>{line(18, c.headerText)}{line(18, c.headerText)}</span></span>
      <span className="flex h-9 flex-col justify-center gap-1.5 px-2" style={{ background: c.footer }}>{line(24, c.footerTitle)}{line(52, c.footerText)}</span>
    </span>
  );
}

export default function ThemePicker({ live, draft, brand, accent }: { live: string; draft: string; brand: string; accent: string }) {
  const [id, setId] = useState(draft);
  const [phone, setPhone] = useState(false);
  const classic: Look = {
    bar: brand, barText: "#ffffff", header: "#ffffff", headerText: brand, nav: "#ffffff", navText: "#111827",
    button: accent, buttonText: "#ffffff", footer: "#f4f6f4", footerText: "#6b7280", footerTitle: "#111827",
  };
  const options = [{ id: CLASSIC, name: "আগের ডিজাইন (সাদা)", ...classic }, ...SITE_THEMES];
  const view = (on: boolean) => `flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${on ? "bg-gray-900 text-white" : "text-gray-600"}`;
  return (
    <div className="space-y-6">
      <form action={saveSettingsForm} className="card p-5">
        <input type="hidden" name="_key" value="theme" />
        <input type="hidden" name="_back" value="/admin/theme" />
        <fieldset>
          <legend className="mb-3 text-lg font-semibold">হেডার, ক্যাটাগরি মেনু ও ফুটারের রং বাছুন</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {options.map((o) => (
              <label key={o.id} className={`relative cursor-pointer rounded-xl border-2 p-2 focus-within:ring-2 focus-within:ring-brand/40 ${id === o.id ? "border-brand" : "border-gray-200 hover:border-gray-400"}`}>
                <input type="radio" name="id" value={o.id} checked={id === o.id} onChange={() => setId(o.id)} className="sr-only" />
                <Mini c={o} />
                <span className="mt-2 flex flex-wrap items-center gap-1.5 text-sm font-medium">
                  {o.name}
                  {live === o.id && <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-800">এখন সাইটে</span>}
                  {draft === o.id && live !== o.id && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">খসড়া</span>}
                </span>
                {id === o.id && <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white"><Check size={14} /></span>}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <SubmitButton>খসড়ায় সেভ করুন</SubmitButton>
          <span className="text-sm text-gray-600">সেভ করলেও হোমপেজ বদলাবে না। উপরে &quot;হোমপেজে আপডেট করুন&quot; চাপলে তবেই বদলাবে।</span>
        </div>
      </form>

      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">প্রিভিউ</h2>
          <div className="flex rounded-lg border border-gray-200 p-0.5">
            <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)} className={view(!phone)}><Monitor size={15} /> কম্পিউটার</button>
            <button type="button" aria-pressed={phone} onClick={() => setPhone(true)} className={view(phone)}><Smartphone size={15} /> মোবাইল</button>
          </div>
        </div>
        <p className="mb-3 text-sm text-gray-600">উপরে যেটা বাছবেন সেটাই এখানে দেখাবে। ফুটার দেখতে ভেতরে নিচে স্ক্রল করুন।</p>
        <ScaledPreview key={phone ? "m" : "d"} src={`/admin/preview?embed=1&theme=${id}`} width={phone ? 390 : 1280} height={phone ? 700 : 760} />
      </section>
    </div>
  );
}

/** আসল মাপে (১২৮০ বা ৩৯০ পিক্সেল) পেজ এঁকে জায়গা অনুযায়ী ছোট করে দেখায় */
function ScaledPreview({ src, width, height }: { src: string; width: number; height: number }) {
  const [scale, setScale] = useState(0);
  const measure = (el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / width)));
    ro.observe(el);
    return () => ro.disconnect();
  };
  return (
    <div ref={measure} style={{ height: height * scale }} className="overflow-hidden">
      <iframe src={src} title="হোমপেজের প্রিভিউ" style={{ width, height, transform: `scale(${scale})`, transformOrigin: "0 0" }} className="rounded-lg border border-gray-300 bg-white" />
    </div>
  );
}
