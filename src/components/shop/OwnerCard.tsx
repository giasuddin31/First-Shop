import { Quote } from "lucide-react";

type Owner = { ownerPhoto: string; ownerName: string; ownerTitle: string; ownerMessage: string };

/** মালিক / CEO-র কার্ড: ছবি, নাম, পদবি, ছোট বার্তা */
export default function OwnerCard({ o, className = "" }: { o: Owner; className?: string }) {
  if (!o.ownerName && !o.ownerPhoto) return null;
  return (
    <section className={`overflow-hidden rounded-2xl border border-gray-200 bg-white ${className}`} aria-label={o.ownerTitle || o.ownerName}>
      <div className="grid items-center sm:grid-cols-[auto_1fr]">
        <div className="flex justify-center bg-gradient-to-b from-brand/10 to-brand/5 px-8 pt-8 sm:h-full sm:items-end sm:px-10 sm:pt-6">
          {o.ownerPhoto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={o.ownerPhoto} alt={o.ownerName} loading="lazy" width={200} height={252}
              className="h-56 w-auto rounded-t-[999px] border-4 border-white object-cover object-top shadow-md sm:h-64" />
          )}
        </div>
        <div className="p-6 text-center sm:p-10 sm:text-left">
          {o.ownerMessage && (
            <p className="relative text-gray-700 sm:text-lg">
              <Quote size={28} className="mx-auto mb-2 text-accent sm:mx-0" aria-hidden="true" />
              {o.ownerMessage}
            </p>
          )}
          <div className={o.ownerMessage ? "mt-5" : ""}>
            <div className="text-2xl font-bold text-brand">{o.ownerName}</div>
            {o.ownerTitle && <div className="mt-1 inline-block rounded-full bg-accent px-3 py-0.5 text-sm font-semibold text-white">{o.ownerTitle}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
