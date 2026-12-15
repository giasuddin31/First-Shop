"use client";
import { useActionState } from "react";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { importProductsAction, type ImportState } from "@/app/actions/admin/import";
import { bnNum } from "@/lib/format";

export default function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importProductsAction, null);
  return (
    <div className="space-y-4">
      <form action={action} className="card space-y-3 p-5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 p-8 text-center hover:border-brand">
          <FileSpreadsheet size={36} className="text-brand" />
          <span className="font-semibold">Excel (.xlsx) বা CSV ফাইল বাছাই করুন</span>
          <span className="text-xs text-gray-500">সর্বোচ্চ ৩ MB, একবারে ৩০০০ প্রোডাক্ট</span>
          <input type="file" name="file" required accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="mt-2 text-sm" />
        </label>
        <button disabled={pending} className="btn-primary w-full">
          {pending ? <><Loader2 size={16} className="animate-spin" /> ইমপোর্ট হচ্ছে... পেজ বন্ধ করবেন না</> : <><Upload size={16} /> ইমপোর্ট করুন</>}
        </button>
      </form>
      {state && "error" in state && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</div>}
      {state && "total" in state && (
        <div className="card space-y-2 p-5 text-sm">
          <h2 className="text-base font-semibold">✓ {state.fileName} ইমপোর্ট শেষ</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg bg-green-50 p-3"><b className="block text-xl text-green-800">{bnNum(state.created)}</b>নতুন প্রোডাক্ট</div>
            <div className="rounded-lg bg-blue-50 p-3"><b className="block text-xl text-blue-800">{bnNum(state.updated)}</b>আগের প্রোডাক্ট আপডেট</div>
            <div className="rounded-lg bg-amber-50 p-3"><b className="block text-xl text-amber-800">{bnNum(state.categoriesCreated)}</b>নতুন ক্যাটাগরি</div>
            <div className={`rounded-lg p-3 ${state.errors.length ? "bg-red-50" : "bg-gray-50"}`}><b className={`block text-xl ${state.errors.length ? "text-red-700" : "text-gray-500"}`}>{bnNum(state.errors.length)}</b>বাদ পড়া সারি</div>
          </div>
          {(state.imageProducts > 0 || state.imageErrors.length > 0) && (
            <p className="rounded-lg bg-gray-50 p-3">
              🖼️ লিংক থেকে <b>{bnNum(state.imageProducts)}</b>টা প্রোডাক্টে মোট <b>{bnNum(state.imagesSaved)}</b>টা ছবি নামিয়ে সাইটে রাখা হয়েছে।
              {state.imageErrors.length > 0 && <span className="text-red-700"> {bnNum(state.imageErrors.length)}টা ছবি নামানো যায়নি (নিচে তালিকা) — প্রোডাক্ট ঠিকই যোগ হয়েছে, ছবিটা এডিট পেজ থেকে দিন।</span>}
            </p>
          )}
          {state.imageErrors.length > 0 && (
            <ul className="max-h-48 list-disc overflow-y-auto pl-5 text-xs text-red-700">
              {state.imageErrors.map((e, i) => <li key={i}>সারি {bnNum(e.row)}, {e.name}: {e.message} <span className="break-all text-gray-500">({e.url})</span></li>)}
            </ul>
          )}
          {state.errors.length > 0 && (
            <ul className="max-h-60 list-disc overflow-y-auto pl-5 text-red-700">
              {state.errors.map((e, i) => <li key={i}>সারি {bnNum(e.row)}: {e.message}</li>)}
            </ul>
          )}
          <p className="text-gray-600">যে প্রোডাক্টে আগে থেকে ছবি আছে, সেখানে নতুন ছবি যোগ হয় না। ছবি না থাকলে প্রোডাক্ট এডিট পেজ থেকে দিন। স্টক কলাম খালি থাকলে স্টক হিসাব বন্ধ থাকে — স্টক হিসাব পেজ থেকে চালু করা যায়।</p>
        </div>
      )}
    </div>
  );
}
