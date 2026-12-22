"use client";
import { useState } from "react";
import { Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { saveLandingSettings } from "@/app/actions/admin/landing";
import { SubmitButton } from "./ui";
import { SingleMedia } from "./MediaInput";
import { taka } from "@/lib/format";
import { LANDING_FONTS } from "@/lib/landing-sections";

type LP = { id: string; title: string; slug: string; published: boolean; seoTitle: string | null; seoDescription: string | null; ogImage: string | null; checkoutTitle: string | null; font: string | null; advanceMode: string; products: { productId: string; preselected: boolean }[] };

export default function LandingSettings({ lp, products }: { lp: LP; products: { id: string; name: string; price: number }[] }) {
  const [list, setList] = useState(lp.products);
  const name = (id: string) => products.find((p) => p.id === id);
  const mv = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= list.length) return; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; setList(n); };
  return (
    <form action={saveLandingSettings} className="space-y-4">
      <input type="hidden" name="id" value={lp.id} />
      <input type="hidden" name="products" value={JSON.stringify(list)} />
      <section className="card p-5">
        <h2 className="mb-1 font-semibold">এই ল্যান্ডিং-এর প্রোডাক্ট লিস্ট</h2>
        <p className="mb-3 text-xs text-gray-500">চেকআউটের উপরে কাস্টমার এখান থেকে প্রোডাক্ট বাছাই করবে। &quot;আগে থেকে সিলেক্টেড&quot; দিলে পেজ খুললেই টিক দেওয়া থাকবে।</p>
        <div className="space-y-2">
          {list.map((p, i) => (
            <div key={p.productId} className="flex items-center gap-2 rounded border p-2 text-sm">
              <span className="flex-1">{name(p.productId)?.name || "(মুছে ফেলা প্রোডাক্ট)"} <span className="text-gray-500">{name(p.productId) && taka(name(p.productId)!.price)}</span></span>
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={p.preselected} onChange={(e) => setList(list.map((x, k) => (k === i ? { ...x, preselected: e.target.checked } : x)))} /> আগে থেকে সিলেক্টেড</label>
              <button type="button" onClick={() => mv(i, -1)}><ArrowUp size={16} /></button>
              <button type="button" onClick={() => mv(i, 1)}><ArrowDown size={16} /></button>
              <button type="button" onClick={() => setList(list.filter((_, k) => k !== i))} className="text-red-600"><Trash2 size={16} /></button>
            </div>
          ))}
          <select className="input" value="" onChange={(e) => e.target.value && setList([...list, { productId: e.target.value, preselected: list.length === 0 }])}>
            <option value="">+ প্রোডাক্ট যোগ করুন</option>
            {products.filter((p) => !list.some((x) => x.productId === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name} — {taka(p.price)}</option>)}
          </select>
        </div>
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">সেটিংস</h2>
        <div><label className="label">নাম</label><input name="title" defaultValue={lp.title} className="input" /></div>
        <div><label className="label">URL</label><div className="flex items-center gap-1 text-sm text-gray-500">/lp/<input name="slug" defaultValue={lp.slug} className="input" /></div></div>
        <div><label className="label">চেকআউটের শিরোনাম (ঐচ্ছিক)</label><input name="checkoutTitle" defaultValue={lp.checkoutTitle || ""} placeholder="যেমন: অর্ডার করতে নিচের ফর্মটি পূরণ করুন" className="input" /></div>
        <div>
          <label className="label" htmlFor="lp-advance">অগ্রিম ডেলিভারি চার্জ</label>
          <select id="lp-advance" name="advanceMode" defaultValue={lp.advanceMode} className="input">
            <option value="DEFAULT">সাইটের সেটিংস অনুযায়ী</option>
            <option value="ON">এই পেজে অগ্রিম লাগবে</option>
            <option value="OFF">এই পেজে অগ্রিম লাগবে না</option>
          </select>
          <p className="mt-1 text-xs text-gray-500">bKash/Nagad নম্বর ও টাকার পরিমাণ দিন: সেটিংস → চেকআউট। নম্বর না দিলে অগ্রিম চাওয়া হবে না।</p>
        </div>
        <div>
          <label className="label">বাংলা ফন্ট</label>
          <select name="font" defaultValue={lp.font || ""} className="input">{LANDING_FONTS.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}</select>
          <p className="mt-1 text-xs text-gray-500">পুরো ল্যান্ডিং পেজের লেখায় এই ফন্ট বসবে (চেকআউট ফর্ম বাদে)।</p>
        </div>
        <div><label className="label">SEO টাইটেল</label><input name="seoTitle" defaultValue={lp.seoTitle || ""} className="input" /></div>
        <div><label className="label">SEO ডেসক্রিপশন</label><textarea name="seoDescription" rows={2} defaultValue={lp.seoDescription || ""} className="input" /></div>
        <SingleMedia name="ogImage" label="শেয়ার ইমেজ" defaultValue={lp.ogImage} />
        <label className="flex items-center gap-2 font-medium"><input type="checkbox" name="published" defaultChecked={lp.published} /> পাবলিশ করুন (সবাই দেখতে পারবে)</label>
      </section>
      <SubmitButton>সেভ করুন</SubmitButton>
    </form>
  );
}
