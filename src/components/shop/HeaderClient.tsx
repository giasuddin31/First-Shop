"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Menu, ShoppingBag, UserRound, X } from "lucide-react";
import { useCart } from "./CartProvider";
import CategorySidebar from "./CategorySidebar";
import Avatar from "./Avatar";
import type { CategoryNode } from "@/lib/catalog";
import { useT } from "./LangProvider";

export function HeaderAccount({ avatar, name }: { avatar?: string | null; name?: string | null }) {
  const t = useT();
  if (name) {
    return (
      <Link href="/account" className="icon-btn rounded-full p-1 hover:bg-gray-100" aria-label={t("আমার অ্যাকাউন্ট")} title={`${t("আমার অ্যাকাউন্ট")} (${name})`}>
        <Avatar src={avatar} name={name} size={32} />
      </Link>
    );
  }
  return (
    <Link href="/account" className="icon-btn rounded-full p-2 hover:bg-gray-100" aria-label={t("আমার অ্যাকাউন্ট")} title={t("আমার অ্যাকাউন্ট")}>
      <UserRound size={22} />
    </Link>
  );
}

export function HeaderCart() {
  const { count, ready } = useCart();
  const t = useT();
  return (
    <Link href="/cart" className="icon-btn relative rounded-full p-2 hover:bg-gray-100" aria-label={t("কার্ট")}>
      <ShoppingBag size={22} />
      {ready && count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs text-white">{count}</span>
      )}
    </Link>
  );
}

export function MobileMenu({ nav, tree }: { nav: { href: string; label: string }[]; tree: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  const [shell, setShell] = useState<Element | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const show = () => {
    // দোকানের মূল div-এর ভেতরেই পোর্টাল — ব্র্যান্ড কালার ও কালার থিম মেনুতেও লাগে
    setShell(btn.current?.closest("[data-shop-shell]") ?? document.body);
    setOpen(true);
  };
  return (
    <>
      <button ref={btn} onClick={show} className="rounded p-1 lg:hidden" aria-label={t("মেনু")}><Menu /></button>
      {/* হেডারে backdrop-blur থাকায় fixed ড্রয়ার হেডারের ভেতরে আটকে যেত — তাই হেডারের বাইরে পোর্টাল */}
      {open && shell && createPortal(
        <div className="fixed inset-0 z-50 bg-black/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="site-drawer h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} className="mb-4" aria-label={t("বন্ধ")}><X /></button>
            <nav className="flex flex-col gap-1">
              {nav.filter((n) => !tree.length || (!n.href.startsWith("/category/") && n.href !== "/shop")).map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="menu-link rounded px-2 py-2.5 hover:bg-gray-100">{n.label}</Link>
              ))}
              <Link href="/account" onClick={() => setOpen(false)} className="menu-link rounded px-2 py-2.5 hover:bg-gray-100">{t("আমার অ্যাকাউন্ট ও পয়েন্ট")}</Link>
            </nav>
            {tree.length > 0 && (
              <>
                <div className="menu-title mb-2 mt-4 border-t pt-4 text-xs font-semibold uppercase text-gray-500">{t("ক্যাটাগরি")}</div>
                <CategorySidebar tree={tree} onNavigate={() => setOpen(false)} />
              </>
            )}
          </div>
        </div>,
        shell,
      )}
    </>
  );
}
