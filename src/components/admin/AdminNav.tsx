"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, ShoppingCart, Package, FolderTree, FileCode2, Users, UserX, ShieldBan, Ticket, Truck,
  Image as ImageIcon, FileText, BarChart3, Settings, UserCog, Menu, X, Boxes, ReceiptText, TrendingUp, Megaphone, Plug, Palette, PanelsTopLeft,
} from "lucide-react";
import { can, type Permission } from "@/lib/permissions";

const NAV: { href: string; label: string; icon: React.ElementType; perm: Permission | null }[] = [
  { href: "/admin", label: "ড্যাশবোর্ড ও রিপোর্ট", icon: LayoutDashboard, perm: "dashboard.view" },
  { href: "/admin/site", label: "পেজ এডিট করুন", icon: PanelsTopLeft, perm: null },
  { href: "/admin/profit", label: "লাভ-ক্ষতি ও খরচ", icon: TrendingUp, perm: "profit.view" },
  { href: "/admin/ads", label: "অ্যাড অ্যাকাউন্ট", icon: Megaphone, perm: "profit.view" },
  { href: "/admin/reports", label: "বিক্রির রিপোর্ট", icon: ReceiptText, perm: "dashboard.view" },
  { href: "/admin/orders", label: "অর্ডার", icon: ShoppingCart, perm: "orders.view" },
  { href: "/admin/products", label: "প্রোডাক্ট", icon: Package, perm: "products.view" },
  { href: "/admin/stock", label: "স্টক হিসাব", icon: Boxes, perm: "products.view" },
  { href: "/admin/categories", label: "ক্যাটাগরি", icon: FolderTree, perm: "categories.edit" },
  { href: "/admin/landing", label: "ল্যান্ডিং পেজ", icon: FileCode2, perm: "landing.edit" },
  { href: "/admin/customers", label: "কাস্টমার", icon: Users, perm: "customers.view" },
  { href: "/admin/abandoned", label: "অ্যাবান্ডনড চেকআউট", icon: UserX, perm: "customers.view" },
  { href: "/admin/blocklist", label: "ফ্রড চেক ও ব্লক", icon: ShieldBan, perm: "blocklist.edit" },
  { href: "/admin/coupons", label: "কুপন / অফার", icon: Ticket, perm: "coupons.edit" },
  { href: "/admin/delivery", label: "ডেলিভারি চার্জ", icon: Truck, perm: "delivery.edit" },
  { href: "/admin/content", label: "হোম: ব্যানার ও রিভিউ", icon: ImageIcon, perm: "content.edit" },
  { href: "/admin/theme", label: "কালার থিম", icon: Palette, perm: "settings.edit" },
  { href: "/admin/pages", label: "পেজ ও ফুটার", icon: FileText, perm: "content.edit" },
  { href: "/admin/tracking", label: "ট্র্যাকিং (Pixel/TikTok)", icon: BarChart3, perm: "tracking.edit" },
  { href: "/admin/settings", label: "সেটিংস", icon: Settings, perm: "settings.edit" },
  { href: "/admin/integrations", label: "ইন্টিগ্রেশন ও অটোমেশন", icon: Plug, perm: "integrations.manage" },
  { href: "/admin/users", label: "স্টাফ, রোল ও পারমিশন", icon: UserCog, perm: "users.manage" },
];

/** "পেজ এডিট করুন" পাতায় অন্তত একটা কার্ড দেখা যাবে এমন অনুমতি */
const EDITOR_PERMS: Permission[] = ["content.edit", "landing.edit", "settings.edit", "products.edit", "categories.edit"];

export default function AdminNav({ perms }: { perms: string[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((n) => (n.perm ? can(perms, n.perm) : EDITOR_PERMS.some((p) => can(perms, p))));
  const list = (
    <nav className="space-y-0.5 p-3">
      {items.map((n) => {
        const active = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
        const Icon = n.icon;
        return (
          <Link key={n.href} href={n.href} onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${active ? "bg-teal-50 font-semibold text-teal-800" : "text-gray-700 hover:bg-gray-50"}`}>
            <Icon size={18} /> {n.label}
          </Link>
        );
      })}
    </nav>
  );
  return (
    <>
      <button onClick={() => setOpen(true)} className="fixed left-3 top-3 z-30 rounded bg-white p-1 shadow lg:hidden" aria-label="মেনু"><Menu /></button>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 overflow-y-auto border-r border-gray-200 bg-white lg:block">
        <div className="p-4 text-lg font-bold">অ্যাডমিন প্যানেল</div>
        {list}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-64 overflow-y-auto bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4"><b>অ্যাডমিন প্যানেল</b><button onClick={() => setOpen(false)} aria-label="বন্ধ করুন"><X /></button></div>
            {list}
          </aside>
        </div>
      )}
    </>
  );
}
