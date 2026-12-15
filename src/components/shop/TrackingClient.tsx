"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ensureVisitorCookies, track } from "@/lib/track-client";

export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    ensureVisitorCookies();
    // fbq লোড হওয়ার জন্য একটু অপেক্ষা
    const t = setTimeout(() => track("PageView"), 300);
    return () => clearTimeout(t);
  }, [pathname]);
  return null;
}

/** অ্যাডমিনের দেওয়া কাস্টম কোড (যেমন অন্য কোনো পিক্সেল) — স্ক্রিপ্টগুলো আসলেই রান হয় */
export function CustomCode({ html, target }: { html: string; target: "head" | "body" }) {
  useEffect(() => {
    const parent = target === "head" ? document.head : document.body;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const added: Node[] = [];
    tpl.content.childNodes.forEach((n) => {
      let node: Node = n.cloneNode(true);
      if (n instanceof HTMLScriptElement) {
        const s = document.createElement("script");
        for (const a of Array.from(n.attributes)) s.setAttribute(a.name, a.value);
        s.text = n.text;
        node = s;
      }
      parent.appendChild(node);
      added.push(node);
    });
    return () => added.forEach((n) => n.parentNode?.removeChild(n));
  }, [html, target]);
  return null;
}
