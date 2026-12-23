"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, Eye, Rocket } from "lucide-react";
import { publishDraftAction, discardDraftAction } from "@/app/actions/admin/draft";
import { ConfirmSubmit, SubmitButton } from "./ui";

/** যে পেজে আছেন, আপডেট/বাতিলের পরে সেখানেই ফেরার জন্য */
function BackField() {
  return <input type="hidden" name="_back" value={`${usePathname()}?${useSearchParams()}`} />;
}

/** উপরের বারে সবসময় থাকে, "হোমপেজ" ও "অর্ডার"-এর পাশে। খসড়া না থাকলে চাপা যায় না */
export function PublishButton({ count }: { count: number }) {
  if (!count)
    return (
      <button type="button" disabled title="নতুন কোনো বদল জমা নেই" className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-500">
        <Check size={16} /> আপডেট<span className="hidden sm:inline"> করা আছে</span>
      </button>
    );
  return (
    <form action={publishDraftAction}>
      <BackField />
      <SubmitButton className="btn-accent whitespace-nowrap px-3 py-2 text-sm"><Rocket size={16} /><span><span className="hidden sm:inline">হোমপেজে </span>আপডেট করুন</span></SubmitButton>
    </form>
  );
}

/** খসড়া জমা থাকলে অ্যাডমিনের সব পেজের উপরে দেখায়: কী জমা আছে, প্রিভিউ, বাতিল */
export default function DraftBar({ pending }: { pending: string[] }) {
  const sp = useSearchParams();
  return (
    <>
      {sp.has("published") && !pending.length && <div role="status" className="bg-green-600 px-4 py-2.5 text-sm font-medium text-white">✓ হোমপেজে আপডেট হয়ে গেছে। কাস্টমাররা এখন নতুনটা দেখছে।</div>}
      {sp.has("discarded") && !pending.length && <div role="status" className="bg-gray-700 px-4 py-2.5 text-sm text-white">খসড়া বাতিল হয়েছে। হোমপেজ আগের মতোই আছে।</div>}
      {sp.has("publishError") && <div role="alert" className="bg-red-600 px-4 py-2.5 text-sm text-white">আপডেট হয়নি, হোমপেজ আগের মতোই আছে। খসড়াও জমা আছে — একটু পরে আবার চেষ্টা করুন।</div>}
      {pending.length > 0 && (
        <div className="sticky top-14 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950">
          <div className="min-w-0 flex-1 basis-48">
            <b>খসড়া জমা আছে:</b> {pending.join(", ")}
            <span className="hidden sm:inline"> — হোমপেজে এখনো যায়নি।</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href="/admin/preview" target="_blank" className="btn-outline px-3 py-2 text-sm"><Eye size={16} /> প্রিভিউ</a>
            <form action={discardDraftAction}><BackField /><ConfirmSubmit className="px-2 py-2 text-sm text-red-700 underline">খসড়া বাতিল</ConfirmSubmit></form>
          </div>
        </div>
      )}
    </>
  );
}
