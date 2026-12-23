"use client";
import { useEffect } from "react";

/**
 * ল্যান্ডিং পেজের রেডি সেকশনের ছোট কাজগুলো — যেমন কাউন্টডাউন টাইমার।
 * data-lp-countdown="24h" → প্রতি ভিজিটরের জন্য প্রথম দেখার পর থেকে ২৪ ঘণ্টা (শেষ হলে আবার শুরু)
 * data-lp-countdown="2026-12-31T23:59" → নির্দিষ্ট সময় পর্যন্ত (ঢাকার সময়)
 */
export default function LandingWidgets({ slug }: { slug: string }) {
  // অর্ডার বাটন সবসময় চেকআউটে নেয় — পেস্ট করা ডিজাইনে id="order" নামে অন্য সেকশন থাকলেও
  useEffect(() => {
    const go = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.('.landing-content a[href="#order"]')) return;
      e.preventDefault();
      document.querySelector(".landing-checkout")?.scrollIntoView({ behavior: "smooth" });
    };
    document.addEventListener("click", go);
    return () => document.removeEventListener("click", go);
  }, []);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-lp-countdown]"));
    if (!els.length) return;
    const targets = els.map((el, i) => {
      const v = (el.dataset.lpCountdown || "24h").trim();
      const hours = v.match(/^(\d+(?:\.\d+)?)h$/);
      if (hours) {
        const ms = Number(hours[1]) * 3600e3;
        const key = `lpcd:${slug}:${i}`;
        let start = Number(localStorage.getItem(key)) || 0;
        if (!start || Date.now() - start >= ms) { start = Date.now(); localStorage.setItem(key, String(start)); }
        return { el, end: start + ms, loop: ms };
      }
      const t = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v}+06:00`).getTime();
      return { el, end: Number.isFinite(t) ? t : Date.now(), loop: 0 };
    });
    const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");
    const tick = () => {
      for (const x of targets) {
        if (x.loop && Date.now() >= x.end) x.end += x.loop;
        const left = Math.max(0, x.end - Date.now()) / 1000;
        const set = (sel: string, n: number) => { const e = x.el.querySelector(sel); if (e) e.textContent = pad(n); };
        set("[data-d]", left / 86400);
        set("[data-h]", (left % 86400) / 3600);
        set("[data-m]", (left % 3600) / 60);
        set("[data-s]", left % 60);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [slug]);
  return null;
}
