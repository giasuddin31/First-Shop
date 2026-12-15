"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type B = { id: string; title: string | null; subtitle: string | null; image: string; mobileImage: string | null; link: string | null; buttonText: string | null };

export default function HeroSlider({ banners }: { banners: B[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length]);
  return (
    <section className="relative overflow-hidden bg-gray-100">
      <div className="flex transition-transform duration-500" style={{ transform: `translateX(-${i * 100}%)` }}>
        {banners.map((b, idx) => (
          <div key={b.id} className="relative w-full shrink-0">
            <picture>
              {b.mobileImage && <source media="(max-width: 640px)" srcSet={b.mobileImage} />}
              <img src={b.image} alt={b.title || ""} className="aspect-[16/7] w-full object-cover sm:aspect-[16/5]" fetchPriority={idx === 0 ? "high" : "auto"} loading={idx === 0 ? "eager" : "lazy"} />
            </picture>
            {(b.title || b.buttonText) && (
              <div className="absolute inset-0 flex items-center bg-gradient-to-r from-black/50 to-transparent">
                <div className="mx-auto w-full max-w-7xl px-4 text-white">
                  {b.title && <h2 className="max-w-xl text-2xl font-bold sm:text-4xl">{b.title}</h2>}
                  {b.subtitle && <p className="mt-2 max-w-lg text-sm sm:text-lg">{b.subtitle}</p>}
                  {b.buttonText && b.link && <Link href={b.link} className="btn-primary mt-4">{b.buttonText}</Link>}
                </div>
              </div>
            )}
            {!b.title && !b.buttonText && b.link && <Link href={b.link} className="absolute inset-0" aria-label="banner" />}
          </div>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
          {banners.map((_, idx) => (
            <button key={idx} onClick={() => setI(idx)} aria-label={`slide ${idx + 1}`} className={`h-2 rounded-full transition-all ${idx === i ? "w-6 bg-white" : "w-2 bg-white/60"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
