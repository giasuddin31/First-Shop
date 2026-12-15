// ক্যাটাগরির আইকন — অ্যাডমিন থেকে নাম বেছে নেওয়া যায়, সাইডবারে দেখায়
import {
  Activity, Apple, Baby, BookOpen, Briefcase, Car, Carrot, Cpu, Dumbbell, Footprints, Gamepad2, Gem, Gift, Glasses, Heart,
  Home, LayoutGrid, Library, Laptop, Package, PawPrint, Pill, Shirt, ShoppingBasket, Smartphone, Sofa, Sparkles, Store,
  Tag, UtensilsCrossed, Watch, Zap, type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, { icon: LucideIcon; label: string; color: string }> = {
  tag: { icon: Tag, label: "সাধারণ", color: "#0f766e" },
  store: { icon: Store, label: "দোকান", color: "#0f766e" },
  shirt: { icon: Shirt, label: "পোশাক / ফ্যাশন", color: "#7c3aed" },
  footprints: { icon: Footprints, label: "জুতা", color: "#92400e" },
  watch: { icon: Watch, label: "ঘড়ি", color: "#334155" },
  glasses: { icon: Glasses, label: "চশমা", color: "#0e7490" },
  gem: { icon: Gem, label: "জুয়েলারি", color: "#db2777" },
  heart: { icon: Heart, label: "কসমেটিকস / বিউটি", color: "#e11d48" },
  sparkles: { icon: Sparkles, label: "স্কিন কেয়ার", color: "#c026d3" },
  baby: { icon: Baby, label: "শিশু", color: "#f472b6" },
  laptop: { icon: Laptop, label: "কম্পিউটার", color: "#2563eb" },
  smartphone: { icon: Smartphone, label: "মোবাইল", color: "#1d4ed8" },
  cpu: { icon: Cpu, label: "ইলেকট্রনিক্স", color: "#ca8a04" },
  zap: { icon: Zap, label: "ইলেকট্রিক্যাল", color: "#eab308" },
  gamepad: { icon: Gamepad2, label: "গেমিং", color: "#4f46e5" },
  book: { icon: BookOpen, label: "বই", color: "#0f766e" },
  library: { icon: Library, label: "লাইব্রেরি", color: "#047857" },
  briefcase: { icon: Briefcase, label: "অফিস / জব", color: "#ea580c" },
  sofa: { icon: Sofa, label: "ফার্নিচার", color: "#c2410c" },
  home: { icon: Home, label: "ঘর সাজানো", color: "#0d9488" },
  basket: { icon: ShoppingBasket, label: "গ্রোসারি", color: "#0f766e" },
  apple: { icon: Apple, label: "ফল", color: "#dc2626" },
  carrot: { icon: Carrot, label: "সবজি", color: "#ea580c" },
  food: { icon: UtensilsCrossed, label: "রেডি ফুড", color: "#b45309" },
  pill: { icon: Pill, label: "ওষুধ", color: "#0891b2" },
  health: { icon: Activity, label: "স্বাস্থ্য", color: "#0d9488" },
  fitness: { icon: Dumbbell, label: "ফিটনেস", color: "#475569" },
  car: { icon: Car, label: "গাড়ি / বাইক", color: "#1e40af" },
  pet: { icon: PawPrint, label: "পোষা প্রাণী", color: "#a16207" },
  gift: { icon: Gift, label: "গিফট", color: "#be123c" },
  package: { icon: Package, label: "অন্যান্য", color: "#57534e" },
  grid: { icon: LayoutGrid, label: "সব", color: "#0f766e" },
};

/** আইকন (রঙিন) → না থাকলে ছবি → না থাকলে সাধারণ ট্যাগ আইকন */
export function CategoryIcon({ icon, image, size = 18, className = "", imageClass }: { icon?: string | null; image?: string | null; size?: number; className?: string; imageClass?: string }) {
  const def = icon ? CATEGORY_ICONS[icon] : undefined;
  if (def) return <def.icon size={size} className={`shrink-0 ${className}`} style={{ color: def.color }} />;
  if (image)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" className={imageClass || "shrink-0 rounded object-cover"} style={imageClass ? undefined : { width: size + 4, height: size + 4 }} loading="lazy" />;
  return <Tag size={size} className={`shrink-0 ${className}`} style={{ color: CATEGORY_ICONS.tag.color }} />;
}
