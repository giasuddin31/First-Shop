"use client";
import { useEffect } from "react";

/**
 * ল্যান্ডিং-এ পেস্ট করা স্ক্রিপ্ট চালায় — সাধারণ HTML পেজে যেভাবে চলত সেভাবেই:
 * একটার পর একটা (বাইরের লাইব্রেরি লোড হওয়ার পর তার পরেরটা), আর পেজ আগেই লোড হয়ে
 * যাওয়ায় DOMContentLoaded/load-এর জন্য অপেক্ষা করা কোডও সাথে সাথে চলে।
 */
export default function LandingScripts({ html }: { html: string }) {
  useEffect(() => {
    let stopped = false;
    const added: HTMLScriptElement[] = [];
    const tpl = document.createElement("template");
    tpl.innerHTML = html;

    const isReadyEvent = (type: string) => type === "DOMContentLoaded" || type === "load";
    /** fn চলার সময় DOMContentLoaded/load-এ যা যোগ হয়, শেষে সেগুলো ডেকে দেয় */
    function withReadyEvents(fn: () => void) {
      const waiting: (() => void)[] = [];
      const docAdd = document.addEventListener, winAdd = window.addEventListener, onload = window.onload;
      const patch = (target: Document | Window, original: typeof docAdd | typeof winAdd) =>
        function (type: string, cb: EventListenerOrEventListenerObject | null, opts?: boolean | AddEventListenerOptions) {
          if (!isReadyEvent(type) || !cb) return (original as typeof winAdd).call(target as Window, type, cb!, opts);
          waiting.push(() => { const e = new Event(type); if (typeof cb === "function") cb.call(target, e); else cb.handleEvent(e); });
        };
      document.addEventListener = patch(document, docAdd) as typeof docAdd;
      window.addEventListener = patch(window, winAdd) as typeof winAdd;
      try { fn(); } finally {
        document.addEventListener = docAdd;
        window.addEventListener = winAdd;
      }
      if (window.onload && window.onload !== onload) { const f = window.onload; waiting.push(() => f.call(window, new Event("load"))); }
      for (const run of waiting) { try { run(); } catch (e) { console.error(e); } }
    }

    (async () => {
      for (const old of Array.from(tpl.content.querySelectorAll("script"))) {
        if (stopped) return;
        const s = document.createElement("script");
        for (const a of Array.from(old.attributes)) s.setAttribute(a.name, a.value);
        s.text = old.text;
        added.push(s);
        if (!s.src) { withReadyEvents(() => document.body.appendChild(s)); continue; }
        const wait = !old.hasAttribute("async");
        const done = new Promise<void>((r) => { s.onload = s.onerror = () => r(); });
        document.body.appendChild(s);
        if (wait) await done;
      }
    })();
    return () => { stopped = true; added.forEach((n) => n.remove()); };
  }, [html]);
  return null;
}
