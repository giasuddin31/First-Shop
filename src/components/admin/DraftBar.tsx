"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { Eye, Rocket } from "lucide-react";
import { publishDraftAction, discardDraftAction } from "@/app/actions/admin/draft";
import { ConfirmSubmit, SubmitButton } from "./ui";

/** খসড়া জমা থাকলে অ্যাডমিনের সব পেজের উপরে দেখায়: প্রিভিউ, আপডেট, বাতিল */
export default function DraftBar({ pending }: { pending: string[] }) {
  const path = usePathname();
  const sp = useSearchParams();
  const back = <input type="hidden" name="_back" value={`${path}?${sp}`} />;
  return (
    <>
      {sp.has("published") && !pending.length && <div role="status" className="bg-green-600 px-4 py-2.5 text-sm font-medium text-white">✓ হোমপেজে আপডেট হয়ে গেছে। কাস্টমাররা এখন নতুনটা দেখছে।</div>}
      {sp.has("discarded") && !pending.length && <div role="status" className="bg-gray-700 px-4 py-2.5 text-sm text-white">খসড়া বাতিল হয়েছে। হোমপেজ আগের মতোই আছে।</div>}
      {sp.has("publishError") && <div role="alert" className="bg-red-600 px-4 py-2.5 text-sm text-white">আপডেট হয়নি, হোমপেজ আগের মতোই আছে। খসড়াও জমা আছে — একটু পরে আবার চেষ্টা করুন।</div>}
      {pending.length > 0 && (
        <div className="sticky top-14 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950">
          <div className="min-w-0 flex-1 basis-64">
            <b>খসড়া জমা আছে:</b> {pending.join(", ")}
            <span className="hidden sm:inline"> — হোমপেজে এখনো যায়নি।</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form action={publishDraftAction}>{back}<SubmitButton className="btn-primary px-3 py-2 text-sm"><Rocket size={16} /> হোমপেজে আপডেট করুন</SubmitButton></form>
            <a href="/admin/preview" target="_blank" className="btn-outline px-3 py-2 text-sm"><Eye size={16} /> প্রিভিউ</a>
            <form action={discardDraftAction}>{back}<ConfirmSubmit className="px-2 py-2 text-sm text-red-700 underline">খসড়া বাতিল</ConfirmSubmit></form>
          </div>
        </div>
      )}
    </>
  );
}
