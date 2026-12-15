// ক্যাটাগরির আইকন — অ্যাডমিন থেকে নাম বেছে নেওয়া যায়, সাইডবারে দেখায়
import {
  Activity, Apple, Baby, BookOpen, Briefcase, Car, Carrot, Cpu, Dumbbell, Footprints, Gamepad2, Gem, Gift, Glasses, Heart,
  Home, LayoutGrid, Library, Laptop, Package, PawPrint, Pill, Shirt, ShoppingBasket, Smartphone, Sofa, Sparkles, Store,
  Tag, UtensilsCrossed, Watch, Zap, Wheat, Droplet, Flame, Cookie, CupSoda, Coffee, Milk, Egg, Fish, Drumstick, Bath, SprayCan,
  CookingPot, Refrigerator, Fan, Lightbulb, Pencil, ToyBrick, Wrench, Sprout, ShoppingBag, Snowflake, Croissant, Candy, Moon, Leaf,
  Headphones, BedDouble, Stethoscope, Popcorn, type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, { icon: LucideIcon; label: string; color: string }> = {
  tag: { icon: Tag, label: "সাধারণ", color: "#194D34" },
  store: { icon: Store, label: "দোকান", color: "#194D34" },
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
  book: { icon: BookOpen, label: "বই", color: "#194D34" },
  library: { icon: Library, label: "লাইব্রেরি", color: "#047857" },
  briefcase: { icon: Briefcase, label: "অফিস / জব", color: "#ea580c" },
  sofa: { icon: Sofa, label: "ফার্নিচার", color: "#c2410c" },
  home: { icon: Home, label: "ঘর সাজানো", color: "#0d9488" },
  basket: { icon: ShoppingBasket, label: "গ্রোসারি", color: "#194D34" },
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
  grid: { icon: LayoutGrid, label: "সব", color: "#194D34" },
  // নিত্য প্রয়োজনীয় / গ্রোসারি
  wheat: { icon: Wheat, label: "চাল, ডাল, আটা", color: "#b45309" },
  oil: { icon: Droplet, label: "তেল / ঘি", color: "#ca8a04" },
  spice: { icon: Flame, label: "মসলা", color: "#dc2626" },
  snacks: { icon: Cookie, label: "বিস্কুট / স্ন্যাকস", color: "#a16207" },
  popcorn: { icon: Popcorn, label: "চিপস / নুডলস", color: "#ea580c" },
  drink: { icon: CupSoda, label: "পানীয় / জুস", color: "#0284c7" },
  tea: { icon: Coffee, label: "চা / কফি", color: "#78350f" },
  milk: { icon: Milk, label: "দুধ / ডেইরি", color: "#0ea5e9" },
  egg: { icon: Egg, label: "ডিম", color: "#d97706" },
  fish: { icon: Fish, label: "মাছ", color: "#0369a1" },
  meat: { icon: Drumstick, label: "মাংস", color: "#b91c1c" },
  frozen: { icon: Snowflake, label: "ফ্রোজেন", color: "#0891b2" },
  bakery: { icon: Croissant, label: "বেকারি", color: "#c2410c" },
  sweets: { icon: Candy, label: "মিষ্টি / চকলেট", color: "#db2777" },
  organic: { icon: Leaf, label: "অর্গানিক / প্রাকৃতিক", color: "#16a34a" },
  // ঘর-গৃহস্থালি
  bath: { icon: Bath, label: "পার্সোনাল কেয়ার", color: "#0d9488" },
  cleaning: { icon: SprayCan, label: "পরিষ্কার-পরিচ্ছন্নতা", color: "#2563eb" },
  kitchen: { icon: CookingPot, label: "রান্নাঘর / হাঁড়ি-পাতিল", color: "#57534e" },
  appliance: { icon: Refrigerator, label: "হোম অ্যাপ্লায়েন্স", color: "#475569" },
  fan: { icon: Fan, label: "ফ্যান / কুলিং", color: "#0e7490" },
  light: { icon: Lightbulb, label: "লাইট / বাতি", color: "#eab308" },
  bed: { icon: BedDouble, label: "বিছানা / চাদর", color: "#7c3aed" },
  tools: { icon: Wrench, label: "টুলস / হার্ডওয়্যার", color: "#64748b" },
  garden: { icon: Sprout, label: "বাগান / গাছ", color: "#15803d" },
  // অন্যান্য
  stationery: { icon: Pencil, label: "স্টেশনারি", color: "#f59e0b" },
  toys: { icon: ToyBrick, label: "খেলনা", color: "#ef4444" },
  bag: { icon: ShoppingBag, label: "ব্যাগ", color: "#9333ea" },
  audio: { icon: Headphones, label: "হেডফোন / অডিও", color: "#1e293b" },
  medical: { icon: Stethoscope, label: "মেডিকেল সামগ্রী", color: "#0891b2" },
  islamic: { icon: Moon, label: "ইসলামিক পণ্য", color: "#047857" },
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
