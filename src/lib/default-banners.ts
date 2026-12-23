// নিত্য সংসারের শুরুর ১৪টা স্লাইডার ব্যানার (public/banners) — পরে অ্যাডমিন থেকে বদলানো/বন্ধ/ডিলিট করা যায়।
// ছবিতেই লেখা ডিজাইন করা, তাই overlay=false; শিরোনাম শুধু alt (স্ক্রিন রিডার/গুগল) হিসেবে থাকে।
export const STARTER_BANNERS: { title: string; link: string }[] = [
  { title: "সংসারের সব কেনাকাটা এক জায়গায়", link: "/shop" },
  { title: "চাল, ডাল ও আটা ন্যায্য দামে", link: "/category/rice-dal-flour" },
  { title: "তেল, ঘি ও মসলা — খাঁটি ও তাজা", link: "/category/oil-ghee" },
  { title: "রান্নাঘর হোক আরও সহজ", link: "/category/kitchenware" },
  { title: "ঘরের কাজ সহজ করুন অ্যাপ্লায়েন্সে", link: "/category/home-appliances" },
  { title: "নিজের যত্নে সেরা পণ্য", link: "/category/personal-care" },
  { title: "ঝকঝকে ঘর, সুস্থ পরিবার", link: "/category/cleaning" },
  { title: "সোনামণির জন্য যত্নের সবকিছু", link: "/category/baby-care" },
  { title: "কিনুন, পয়েন্ট জমান, গিফট বক্স জিতুন", link: "/account" },
  { title: "সারা দেশে হোম ডেলিভারি", link: "/shop" },
  { title: "নতুন ইলেকট্রনিক্স ও গ্যাজেট — ৪০% পর্যন্ত ছাড়", link: "/category/electronics-gadgets" },
  { title: "শিশুদের রঙিন পোশাক — নতুন কালেকশন", link: "/category/kids-fashion" },
  { title: "গ্লো অ্যান্ড বিউটি — মেকআপ ও স্কিন কেয়ার", link: "/category/beauty" },
  { title: "তাজা বাজার সরাসরি আপনার দরজায়", link: "/category/fruits-vegetables" },
];

/** ডাটাবেসে বসানোর মতো করে সাজানো শুরুর ব্যানার */
export const starterBannerRows = () =>
  STARTER_BANNERS.map((b, i) => ({ title: b.title, image: `/banners/hero-${i + 1}.webp`, mobileImage: `/banners/hero-${i + 1}-m.webp`, link: b.link, placement: "hero", overlay: false }));

type StarterRow = ReturnType<typeof starterBannerRows>[number];
type BannerDb = {
  banner: {
    findFirst(args: { where: object }): Promise<unknown>;
    count(): Promise<number>;
    create(args: { data: StarterRow & { sortOrder: number } }): Promise<unknown>;
  };
};

/** যে ব্যানার এখনো নেই (একই ছবি দিয়ে) শুধু সেগুলো যোগ করে — কতটা যোগ হলো ফেরত দেয় */
export async function addStarterBanners(db: BannerDb) {
  let added = 0;
  let order = await db.banner.count();
  for (const row of starterBannerRows()) {
    if (await db.banner.findFirst({ where: { image: row.image } })) continue;
    await db.banner.create({ data: { ...row, sortOrder: order++ } });
    added++;
  }
  return added;
}
