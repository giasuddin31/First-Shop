import { ShoppingBasket } from "lucide-react";

/** ছবি না থাকা প্রোডাক্টের জায়গায় — নামের আদ্যক্ষর আর ঝুড়ির আইকন, ব্র্যান্ডের হালকা রঙে */
export default function NoImage({ name, big = false }: { name: string; big?: boolean }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-brand/5 to-accent/10 p-3 text-center">
      <ShoppingBasket className={`text-brand/40 ${big ? "h-20 w-20" : "h-10 w-10"}`} strokeWidth={1.4} />
      <span className={`line-clamp-2 font-semibold text-brand/70 ${big ? "text-lg" : "text-xs"}`}>{name}</span>
    </div>
  );
}
