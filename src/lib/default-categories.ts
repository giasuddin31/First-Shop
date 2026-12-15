// নিত্য সংসারের জন্য শুরুর ক্যাটাগরি — নতুন ইনস্টলে নিজে থেকে তৈরি হয়,
// আর অ্যাডমিন > ক্যাটাগরি থেকে "ডিফল্ট ক্যাটাগরি যোগ করুন" চাপলে যেগুলো নেই সেগুলো যোগ হয়।
// সব পরে অ্যাডমিন থেকে নাম/আইকন/সিরিয়াল বদলানো বা ডিলিট করা যায়।
export type DefaultCategory = { name: string; slug: string; icon: string; children?: [name: string, slug: string][] };

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "চাল, ডাল ও আটা", slug: "rice-dal-flour", icon: "wheat", children: [["চাল", "rice"], ["ডাল", "dal"], ["আটা ও ময়দা", "atta-maida"], ["সুজি, চিড়া ও মুড়ি", "suji-chira-muri"]] },
  { name: "তেল ও ঘি", slug: "oil-ghee", icon: "oil", children: [["সয়াবিন তেল", "soybean-oil"], ["সরিষার তেল", "mustard-oil"], ["ঘি ও বাটার", "ghee-butter"]] },
  { name: "মসলা, লবণ ও চিনি", slug: "spices", icon: "spice", children: [["গুঁড়া মসলা", "powder-spices"], ["আস্ত মসলা", "whole-spices"], ["রেডি মিক্স মসলা", "ready-mix-spices"], ["লবণ ও চিনি", "salt-sugar"]] },
  { name: "নাস্তা ও স্ন্যাকস", slug: "snacks", icon: "snacks", children: [["বিস্কুট", "biscuits"], ["চিপস ও চানাচুর", "chips-chanachur"], ["নুডলস ও পাস্তা", "noodles-pasta"], ["কেক ও বেকারি", "cake-bakery"], ["চকলেট ও ক্যান্ডি", "chocolate-candy"]] },
  { name: "চা, কফি ও পানীয়", slug: "beverages", icon: "tea", children: [["চা", "tea"], ["কফি", "coffee"], ["জুস ও সফট ড্রিংক", "juice-soft-drinks"], ["পানি", "water"]] },
  { name: "দুধ, ডিম ও ডেইরি", slug: "dairy-eggs", icon: "milk", children: [["তরল দুধ", "liquid-milk"], ["গুঁড়া দুধ", "powder-milk"], ["দই ও পনির", "yogurt-cheese"], ["ডিম", "eggs"]] },
  { name: "মাছ ও মাংস", slug: "fish-meat", icon: "fish", children: [["মাছ", "fish"], ["মুরগি", "chicken"], ["গরু ও খাসি", "beef-mutton"], ["ফ্রোজেন খাবার", "frozen-food"]] },
  { name: "ফল ও সবজি", slug: "fruits-vegetables", icon: "carrot", children: [["তাজা ফল", "fresh-fruits"], ["তাজা সবজি", "fresh-vegetables"], ["শুকনো ফল ও বাদাম", "dry-fruits-nuts"]] },
  { name: "সস, আচার ও মধু", slug: "sauce-pickle-honey", icon: "food", children: [["সস ও কেচাপ", "sauce-ketchup"], ["আচার", "pickles"], ["মধু ও জ্যাম", "honey-jam"]] },
  { name: "পার্সোনাল কেয়ার", slug: "personal-care", icon: "bath", children: [["সাবান ও বডিওয়াশ", "soap-bodywash"], ["শ্যাম্পু ও চুলের যত্ন", "hair-care"], ["দাঁতের যত্ন", "oral-care"], ["শেভিং ও পুরুষের যত্ন", "mens-care"], ["মেয়েদের যত্ন", "feminine-care"]] },
  { name: "বিউটি ও কসমেটিকস", slug: "beauty", icon: "heart", children: [["স্কিন কেয়ার", "skin-care"], ["মেকআপ", "makeup"], ["পারফিউম ও বডি স্প্রে", "perfume"]] },
  { name: "শিশুর যত্ন", slug: "baby-care", icon: "baby", children: [["ডায়াপার", "diapers"], ["বেবি ফুড", "baby-food"], ["বেবি স্কিন কেয়ার", "baby-skin-care"], ["খেলনা", "toys"]] },
  { name: "পরিষ্কার-পরিচ্ছন্নতা", slug: "cleaning", icon: "cleaning", children: [["ডিটারজেন্ট", "detergent"], ["ডিশ ওয়াশ", "dish-wash"], ["ফ্লোর ও টয়লেট ক্লিনার", "floor-toilet-cleaner"], ["টিস্যু ও পেপার", "tissue-paper"], ["মশা ও পোকা নিরোধক", "pest-control"]] },
  { name: "রান্নাঘরের সামগ্রী", slug: "kitchenware", icon: "kitchen", children: [["হাঁড়ি-পাতিল", "cookware"], ["প্লেট, গ্লাস ও বাটি", "dinnerware"], ["স্টোরেজ বক্স", "storage"], ["ছুরি ও কাটিং টুলস", "kitchen-tools"]] },
  { name: "হোম অ্যাপ্লায়েন্স", slug: "home-appliances", icon: "appliance", children: [["ব্লেন্ডার ও জুসার", "blender-juicer"], ["রাইস কুকার ও প্রেশার কুকার", "cookers"], ["ইলেকট্রিক কেটলি", "kettle"], ["ইস্ত্রি", "iron"], ["ফ্যান", "fans"]] },
  { name: "ইলেকট্রনিক্স ও গ্যাজেট", slug: "electronics-gadgets", icon: "smartphone", children: [["মোবাইল এক্সেসরিজ", "mobile-accessories"], ["চার্জার ও ক্যাবল", "chargers-cables"], ["হেডফোন ও স্পিকার", "audio"], ["লাইট ও বাল্ব", "lights"], ["পাওয়ার ব্যাংক", "power-bank"]] },
  { name: "ঘর সাজানো ও বিছানা", slug: "home-living", icon: "bed", children: [["বিছানার চাদর ও বালিশ", "bedding"], ["পর্দা", "curtains"], ["ডেকোরেশন", "decor"], ["বাথরুম সামগ্রী", "bathroom"]] },
  { name: "ফ্যাশন", slug: "fashion", icon: "shirt", children: [["ছেলেদের পোশাক", "mens-fashion"], ["মেয়েদের পোশাক", "womens-fashion"], ["শিশুদের পোশাক", "kids-fashion"], ["জুতা", "shoes"], ["ব্যাগ ও ঘড়ি", "bags-watches"]] },
  { name: "স্বাস্থ্য ও মেডিকেল", slug: "health", icon: "medical", children: [["ফার্স্ট এইড", "first-aid"], ["হেলথ ডিভাইস", "health-devices"], ["ভিটামিন ও সাপ্লিমেন্ট", "supplements"]] },
  { name: "স্টেশনারি ও অফিস", slug: "stationery", icon: "stationery", children: [["খাতা ও কলম", "notebooks-pens"], ["স্কুল সামগ্রী", "school-supplies"], ["অফিস সামগ্রী", "office-supplies"]] },
  { name: "টুলস ও হার্ডওয়্যার", slug: "tools-hardware", icon: "tools", children: [["ইলেকট্রিক সামগ্রী", "electrical"], ["হ্যান্ড টুলস", "hand-tools"]] },
  { name: "বাগান ও গাছ", slug: "garden", icon: "garden" },
  { name: "পোষা প্রাণী", slug: "pet-care", icon: "pet" },
  { name: "ইসলামিক পণ্য", slug: "islamic", icon: "islamic", children: [["জায়নামাজ ও টুপি", "prayer-mat-cap"], ["তসবিহ ও আতর", "tasbih-attar"], ["কুরআন ও ইসলামিক বই", "islamic-books"]] },
  { name: "গিফট আইটেম", slug: "gift-items", icon: "gift" },
];

type CatDb = {
  category: {
    findFirst(args: { where: object; select?: object; orderBy?: object }): Promise<{ id: string; sortOrder: number } | null>;
    create(args: { data: { name: string; slug: string; icon?: string; sortOrder: number; parentId?: string | null } }): Promise<{ id: string; sortOrder: number }>;
  };
};

/** যেগুলো নেই শুধু সেগুলো যোগ করে (slug বা একই নামে মিললে বাদ) — কতটা যোগ হলো ফেরত দেয় */
export async function addDefaultCategories(db: CatDb) {
  let added = 0;
  const last = await db.category.findFirst({ where: { parentId: null }, orderBy: { sortOrder: "desc" }, select: { id: true, sortOrder: true } });
  let order = (last?.sortOrder ?? -1) + 1;
  for (const c of DEFAULT_CATEGORIES) {
    let root = await db.category.findFirst({ where: { OR: [{ slug: c.slug }, { name: c.name, parentId: null }] }, select: { id: true, sortOrder: true } });
    if (!root) {
      root = await db.category.create({ data: { name: c.name, slug: c.slug, icon: c.icon, sortOrder: order++, parentId: null } });
      added++;
    }
    for (const [i, [name, slug]] of (c.children ?? []).entries()) {
      const exists = await db.category.findFirst({ where: { OR: [{ slug }, { name, parentId: root.id }] }, select: { id: true, sortOrder: true } });
      if (exists) continue;
      await db.category.create({ data: { name, slug, sortOrder: i, parentId: root.id } });
      added++;
    }
  }
  return added;
}
