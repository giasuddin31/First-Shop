import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { allowedParts, DRAFT_PARTS, pendingParts } from "@/lib/draft";
import DraftBar, { PublishButton } from "@/components/admin/DraftBar";
import AdminNav from "@/components/admin/AdminNav";
import { logoutAction } from "@/app/actions/auth";
import { LogOut, Home, ShoppingCart, UserRound } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "অ্যাডমিন", template: "%s | অ্যাডমিন" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin();
  const pending = await pendingParts(u.permissions);
  return (
    <div className="admin-ui min-h-screen bg-white lg:flex">
      <AdminNav perms={u.permissions} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-end gap-3 border-b border-gray-200 bg-white pl-14 pr-3 sm:gap-4 sm:pr-4 lg:pl-6">
          <Link href="/" target="_blank" title="সাইটের হোমপেজ (নতুন ট্যাবে)" className="flex items-center gap-1 whitespace-nowrap text-sm text-gray-600 hover:text-brand"><Home size={16} className="hidden sm:block" /> হোমপেজ</Link>
          {can(u.permissions, "orders.view") && <Link href="/admin/orders" className="flex items-center gap-1 whitespace-nowrap text-sm text-gray-600 hover:text-brand"><ShoppingCart size={16} className="hidden sm:block" /> অর্ডার</Link>}
          {allowedParts(u.permissions).length > 0 && <PublishButton count={pending.length} />}
          <span className="hidden flex-1 sm:block" />
          <Link href="/admin/account" title="আমার অ্যাকাউন্ট" className="whitespace-nowrap text-sm"><UserRound size={16} aria-label="আমার অ্যাকাউন্ট" className="sm:hidden" /><span className="hidden sm:inline"><b>{u.name}</b> <span className="text-gray-500">({u.roleName})</span></span></Link>
          <form action={logoutAction}><button className="flex items-center gap-1 text-sm text-gray-600 hover:text-red-600"><LogOut size={16} aria-label="লগআউট" /> <span className="hidden sm:inline">লগআউট</span></button></form>
        </header>
        <DraftBar pending={pending.map((p) => DRAFT_PARTS[p].label)} />
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
