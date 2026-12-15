"use client";
import { createContext, useContext, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { makeT, type Lang, type T } from "@/lib/i18n";
import { setLang } from "@/app/actions/lang";

const Ctx = createContext<T>(makeT("bn"));

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const t = useMemo(() => makeT(lang), [lang]);
  return <Ctx.Provider value={t}>{children}</Ctx.Provider>;
}

/** ক্লায়েন্ট কম্পোনেন্টে অনুবাদ: const t = useT(); t("কার্ট"), t.n(5), t.lang */
export function useT() {
  return useContext(Ctx);
}

/** হেডারের "বাংলা | EN" বোতাম — কুকিতে পছন্দ রাখে আর পেজ নতুন ভাষায় আনে */
export function LangSwitch({ className = "" }: { className?: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (l: Lang) => {
    if (l === t.lang || pending) return;
    start(async () => {
      await setLang(l);
      router.refresh();
    });
  };
  const btn = (l: Lang, label: string) => (
    <button type="button" onClick={() => set(l)} aria-pressed={t.lang === l} lang={l}
      className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${t.lang === l ? "bg-brand text-white" : "text-gray-600 hover:text-brand"}`}>
      {label}
    </button>
  );
  return (
    <div role="group" aria-label={t("ভাষা")} className={`flex items-center rounded-full border border-gray-200 bg-white p-0.5 ${pending ? "opacity-60" : ""} ${className}`}>
      {btn("bn", "বাংলা")}
      {btn("en", "EN")}
    </div>
  );
}
