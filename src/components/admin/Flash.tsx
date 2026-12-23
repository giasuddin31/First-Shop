export default function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  if (sp.draft) return <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">✓ খসড়ায় সেভ হয়েছে। হোমপেজ এখনো আগের মতোই আছে — দেখাতে চাইলে উপরে <b>&quot;হোমপেজে আপডেট করুন&quot;</b> চাপুন।</div>;
  if (sp.saved) return <div className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">✓ সেভ হয়েছে</div>;
  if (sp.deleted) return <div className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">✓ ডিলিট হয়েছে</div>;
  if (sp.error) return <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{String(sp.error)}</div>;
  if (sp.denied) return <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">এই অংশ দেখার অনুমতি আপনার নেই।</div>;
  return null;
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pl-10 lg:pl-0">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
