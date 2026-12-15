"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "./LangProvider";

type B = { id: string; title: string | null; subtitle: string | null; image: string; mobileImage: string | null; link: string | null; buttonText: string | null; overlay?: boolean };

/** বড় ব্যানার স্লাইডার — ৫ সেকেন্ডে অটো-প্লে, দুই পাশে তীর, নিচে ডট, মোবাইলে সোয়াইপ, মাউস রাখলে থামে */
export default function HeroSlider({ banners }: { banners: B[] }) {
  const t = useT();
  const n = banners.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    if (n < 2 || paused) return;
    const timer = setInterval(() => go(1), 5000);
    return () => clearInterval(timer);
  }, [n, paused, go, i]);

  return (
    <section
      className="group relative overflow-hidden bg-gray-100"
      aria-roledescription="carousel"
      aria-label={t("অফার ব্যানার")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => {
        const s = touch.current;
        touch.current = null;
        setPaused(false);
        if (s == null) return;
        const dx = e.changedTouches[0].clientX - s;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
      }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); }}
    >
      <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
        {banners.map((b, idx) => {
          const overlay = b.overlay !== false && (b.title || b.buttonText);
          return (
            <div key={b.id} className="relative w-full shrink-0" aria-hidden={idx !== i} role="group" aria-roledescription="slide" aria-label={`${t.n(idx + 1)} / ${t.n(n)}`}>
              <picture>
                {b.mobileImage && <source media="(max-width: 640px)" srcSet={b.mobileImage} />}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={b.image}
                  alt={b.title || ""}
                  className={`w-full object-cover sm:aspect-[12/5] ${b.mobileImage ? "aspect-[2/1]" : "aspect-[16/8]"}`}
                  fetchPriority={idx === 0 ? "high" : "auto"}
                  loading={idx === 0 ? "eager" : "lazy"}
                  draggable={false}
                />
              </picture>
              {overlay && (
                <div className="absolute inset-0 flex items-center bg-gradient-to-r from-black/50 to-transparent">
                  <div className="mx-auto w-full max-w-7xl px-14 text-white sm:px-16">
                    {b.title && <h2 className="max-w-xl text-2xl font-bold sm:text-4xl">{b.title}</h2>}
                    {b.subtitle && <p className="mt-2 max-w-lg text-sm sm:text-lg">{b.subtitle}</p>}
                    {b.buttonText && b.link && <Link href={b.link} tabIndex={idx === i ? 0 : -1} className="btn-accent mt-4">{b.buttonText}</Link>}
                  </div>
                </div>
              )}
              {!overlay && b.link && <Link href={b.link} tabIndex={idx === i ? 0 : -1} className="absolute inset-0" aria-label={b.title || t("অফার দেখুন")} />}
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label={t("আগের ব্যানার")}
            className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-accent shadow-md transition hover:scale-110 hover:bg-white sm:left-4 sm:h-11 sm:w-11">
            <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.5} />
          </button>
          <button type="button" onClick={() => go(1)} aria-label={t("পরের ব্যানার")}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-accent shadow-md transition hover:scale-110 hover:bg-white sm:right-4 sm:h-11 sm:w-11">
            <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.5} />
          </button>
          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5 sm:bottom-3">
            {banners.map((_, idx) => (
              <button key={idx} type="button" onClick={() => setI(idx)} aria-label={t("ব্যানার {n}", { n: idx + 1 })} aria-current={idx === i}
                className={`h-2 rounded-full shadow transition-all ${idx === i ? "w-6 bg-accent" : "w-2 bg-white/80 hover:bg-white"}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
