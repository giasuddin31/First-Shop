import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

/** পুরো কার্ডে চাপলে এডিট খোলে, ডান কোণের তীরে চাপলে পেজটা নতুন ট্যাবে */
export default function PageCard({ emoji, title, edit, view, note }: { emoji: string; title: string; edit: string; view?: string; note?: string }) {
  return (
    <div className="card relative flex min-h-24 flex-col p-4 transition hover:border-teal-600 hover:shadow-md">
      <h3 className={`font-bold leading-snug [overflow-wrap:anywhere] ${view ? "pr-10" : ""}`}>
        <Link href={edit} className="rounded-2xl after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-teal-600">
          <span aria-hidden className="mr-1.5">{emoji}</span>{title}
          <span aria-hidden className="mt-1.5 block text-sm font-medium text-teal-700">✏️ এডিট করুন</span>
        </Link>
      </h3>
      {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
      {view && (
        <a href={view} target="_blank" rel="noopener" title="সাইটে দেখুন (নতুন ট্যাবে)" aria-label={`${title} — সাইটে দেখুন (নতুন ট্যাবে)`}
          className="absolute right-3 top-3 z-[1] flex h-8 w-8 items-center justify-center rounded-lg bg-white text-gray-600 shadow-sm hover:bg-teal-700 hover:text-white">
          <ArrowUpRight size={16} />
        </a>
      )}
    </div>
  );
}
