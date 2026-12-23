"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { CategoryIcon } from "@/lib/category-icons";
import type { CategoryNode } from "@/lib/catalog";
import { useT } from "./LangProvider";

/** বাম পাশের ক্যাটাগরি মেনু: "সব প্রোডাক্ট" + আইকনসহ ক্যাটাগরি, তীরে চাপলে সাব-ক্যাটাগরি খোলে */
export default function CategorySidebar({ tree, onNavigate }: { tree: CategoryNode[]; onNavigate?: () => void }) {
  const t = useT();
  const path = decodeURIComponent(usePathname() || "");
  const active = path.startsWith("/category/") ? path.slice(10) : path === "/shop" ? "__all" : "";
  const isOpenByDefault = (n: CategoryNode) => n.slug === active || n.children.some((c) => c.slug === active);
  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(tree.filter(isOpenByDefault).map((n) => [n.id, true])));

  const row = "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[15px] transition-colors";
  const on = "cat-on bg-brand/10 font-semibold text-brand";
  const off = "cat-off text-gray-700 hover:bg-gray-100";

  return (
    <nav aria-label={t("ক্যাটাগরি")} className="site-cats space-y-0.5">
      <Link href="/shop" onClick={onNavigate} className={`${row} ${active === "__all" ? on : off}`}>
        <LayoutGrid size={18} className="cat-all shrink-0" />
        <span className="flex-1 font-semibold">{t("সব প্রোডাক্ট")}</span>
      </Link>
      {tree.map((n) => {
        const hasKids = n.children.length > 0;
        const expanded = !!open[n.id];
        return (
          <div key={n.id}>
            <div className={`${row} pr-1 ${active === n.slug ? on : off}`}>
              <CategoryIcon icon={n.icon} image={n.image} />
              <Link href={`/category/${n.slug}`} onClick={onNavigate} className="flex-1 truncate" title={n.name}>{n.name}</Link>
              {hasKids ? (
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [n.id]: !expanded }))}
                  aria-expanded={expanded}
                  aria-label={`${n.name} — ${(expanded ? t("সাব-ক্যাটাগরি বন্ধ") : t("সাব-ক্যাটাগরি খুলুন"))}`}
                  className="cat-arrow -my-2 flex h-9 w-9 items-center justify-center rounded-md text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                >
                  <ChevronRight size={16} className={`transition-transform ${expanded ? "rotate-90" : ""}`} />
                </button>
              ) : (
                <ChevronRight size={16} className="cat-arrow mr-2.5 text-gray-300" aria-hidden />
              )}
            </div>
            {hasKids && expanded && (
              <div className="cat-kids mb-1 ml-6 border-l border-gray-200 pl-2">
                {n.children.map((c) => (
                  <Link key={c.id} href={`/category/${c.slug}`} onClick={onNavigate}
                    className={`flex min-h-10 items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${active === c.slug ? on : off}`}>
                    <CategoryIcon icon={c.icon} image={c.image} size={15} />
                    <span className="truncate">{c.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

/** ডেস্কটপে বাম পাশে সাইডবার + ডান পাশে পেজের কনটেন্ট */
export function WithSidebar({ tree, children }: { tree: CategoryNode[]; children: React.ReactNode }) {
  if (!tree.length) return <>{children}</>;
  return (
    <div className="mx-auto max-w-7xl gap-6 px-4 lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <div className="site-cats-panel sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-xl border border-gray-200 bg-white p-2">
          <CategorySidebar tree={tree} />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
