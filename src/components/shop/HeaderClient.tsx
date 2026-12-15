"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, ShoppingBag, X } from "lucide-react";
import { useCart } from "./CartProvider";

export function HeaderCart() {
  const { count, ready } = useCart();
  return (
    <Link href="/cart" className="relative rounded-full p-2 hover:bg-gray-100" aria-label="কার্ট">
      <ShoppingBag size={22} />
      {ready && count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs text-white">{count}</span>
      )}
    </Link>
  );
}

export function MobileMenu({ nav }: { nav: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded p-1 lg:hidden" aria-label="মেনু"><Menu /></button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} className="mb-4" aria-label="বন্ধ"><X /></button>
            <nav className="flex flex-col gap-1">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded px-2 py-2.5 hover:bg-gray-100">{n.label}</Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
