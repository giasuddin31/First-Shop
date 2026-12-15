"use client";
import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "./LangProvider";

/** প্রোডাক্ট কার্ডের পাশাপাশি স্লাইডার (মোবাইলে আঙুলে সরে, কম্পিউটারে তীর) */
export default function ProductCarousel({ children }: { children: React.ReactNode }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const go = (d: number) => box.current?.scrollBy({ left: d * box.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="relative">
      <div ref={box} className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-3 sm:gap-4 [&>*]:w-[46%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[31%] lg:[&>*]:w-[19%]">
        {children}
      </div>
      <button onClick={() => go(-1)} aria-label={t("আগের প্রোডাক্ট")} className="absolute -left-3 top-[35%] hidden h-10 w-10 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-gray-200 hover:bg-gray-50 md:flex"><ChevronLeft size={20} /></button>
      <button onClick={() => go(1)} aria-label={t("পরের প্রোডাক্ট")} className="absolute -right-3 top-[35%] hidden h-10 w-10 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-gray-200 hover:bg-gray-50 md:flex"><ChevronRight size={20} /></button>
    </div>
  );
}
