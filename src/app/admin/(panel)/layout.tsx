import { requireAdmin } from "@/lib/auth";
import { DRAFT_PARTS, pendingParts } from "@/lib/draft";
import DraftBar from "@/components/admin/DraftBar";
import AdminNav from "@/components/admin/AdminNav";
import { logoutAction } from "@/app/actions/auth";
import { LogOut, ExternalLink } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "অ্যাডমিন", template: "%s | অ্যাডমিন" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin();
  const pending = await pendingParts(u.permissions);
  return (
    <div className="min-h-screen bg-gray-50 lg:flex">
      <AdminNav perms={u.permissions} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-end gap-4 border-b border-gray-200 bg-white px-4">
          <Link href="/" target="_blank" className="flex items-center gap-1 text-sm text-gray-600 hover:text-brand"><ExternalLink size={14} /> সাইট দেখুন</Link>
          <Link href="/admin/account" className="text-sm"><b>{u.name}</b> <span className="text-gray-500">({u.roleName})</span></Link>
          <form action={logoutAction}><button className="flex items-center gap-1 text-sm text-gray-600 hover:text-red-600"><LogOut size={14} /> লগআউট</button></form>
        </header>
        <DraftBar pending={pending.map((p) => DRAFT_PARTS[p].label)} />
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
