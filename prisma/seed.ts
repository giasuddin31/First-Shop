/**
 * প্রথমবার ডাটাবেস সাজানো: রোল, মালিকের অ্যাকাউন্ট, ডেলিভারি জোন/জেলা, পেজ (About + পলিসি)।
 * চালান: npm run db:seed   (বারবার চালালেও আগের ডেটা নষ্ট হয় না)
 * ডেমো প্রোডাক্টও চাইলে: SEED_DEMO=1 npm run db:seed
 */
import "dotenv/config";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { databaseUrl } from "./database-url";
import { PrismaClient } from "../src/generated/prisma/client";
import { PAGES } from "./seed-pages";
import { fillEnglishPages, PAGES_EN } from "./seed-pages-en";
import { addDefaultCategories } from "../src/lib/default-categories";
import { addStarterBanners } from "../src/lib/default-banners";

const db = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl()!) });

const en = (bn: string, e: string) => `${bn} (${e})`;
const OUTSIDE: [string, string][] = [
  ["মানিকগঞ্জ", "Manikganj"], ["মুন্সিগঞ্জ", "Munshiganj"], ["ফরিদপুর", "Faridpur"], ["গোপালগঞ্জ", "Gopalganj"],
  ["মাদারীপুর", "Madaripur"], ["রাজবাড়ী", "Rajbari"], ["শরীয়তপুর", "Shariatpur"], ["কিশোরগঞ্জ", "Kishoreganj"], ["টাঙ্গাইল", "Tangail"],
  ["চট্টগ্রাম", "Chattogram"], ["কক্সবাজার", "Cox's Bazar"], ["কুমিল্লা", "Cumilla"], ["ব্রাহ্মণবাড়িয়া", "Brahmanbaria"],
  ["চাঁদপুর", "Chandpur"], ["ফেনী", "Feni"], ["লক্ষ্মীপুর", "Lakshmipur"], ["নোয়াখালী", "Noakhali"], ["খাগড়াছড়ি", "Khagrachhari"],
  ["রাঙ্গামাটি", "Rangamati"], ["বান্দরবান", "Bandarban"],
  ["রাজশাহী", "Rajshahi"], ["বগুড়া", "Bogura"], ["জয়পুরহাট", "Joypurhat"], ["নওগাঁ", "Naogaon"], ["নাটোর", "Natore"],
  ["চাঁপাইনবাবগঞ্জ", "Chapainawabganj"], ["পাবনা", "Pabna"], ["সিরাজগঞ্জ", "Sirajganj"],
  ["খুলনা", "Khulna"], ["বাগেরহাট", "Bagerhat"], ["সাতক্ষীরা", "Satkhira"], ["যশোর", "Jashore"], ["ঝিনাইদহ", "Jhenaidah"],
  ["মাগুরা", "Magura"], ["নড়াইল", "Narail"], ["কুষ্টিয়া", "Kushtia"], ["চুয়াডাঙ্গা", "Chuadanga"], ["মেহেরপুর", "Meherpur"],
  ["বরিশাল", "Barishal"], ["ভোলা", "Bhola"], ["ঝালকাঠি", "Jhalokati"], ["পটুয়াখালী", "Patuakhali"], ["পিরোজপুর", "Pirojpur"], ["বরগুনা", "Barguna"],
  ["সিলেট", "Sylhet"], ["মৌলভীবাজার", "Moulvibazar"], ["হবিগঞ্জ", "Habiganj"], ["সুনামগঞ্জ", "Sunamganj"],
  ["রংপুর", "Rangpur"], ["দিনাজপুর", "Dinajpur"], ["গাইবান্ধা", "Gaibandha"], ["কুড়িগ্রাম", "Kurigram"], ["লালমনিরহাট", "Lalmonirhat"],
  ["নীলফামারী", "Nilphamari"], ["পঞ্চগড়", "Panchagarh"], ["ঠাকুরগাঁও", "Thakurgaon"],
  ["ময়মনসিংহ", "Mymensingh"], ["জামালপুর", "Jamalpur"], ["নেত্রকোনা", "Netrokona"], ["শেরপুর", "Sherpur"],
];

async function zone(name: string, charge: number, sortOrder: number, locs: string[]) {
  let z = await db.deliveryZone.findFirst({ where: { name } });
  if (!z) z = await db.deliveryZone.create({ data: { name, charge, sortOrder } });
  for (const [i, l] of locs.entries()) {
    await db.deliveryLocation.upsert({ where: { name: l }, create: { name: l, zoneId: z.id, sortOrder: i }, update: {} });
  }
}

async function placeholder(label: string, color: string) {
  const dir = path.resolve(process.env.UPLOAD_DIR || "./uploads", "demo");
  await fs.mkdir(dir, { recursive: true });
  const name = label.toLowerCase().replace(/\W+/g, "-") + ".webp";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="50%" font-family="sans-serif" font-size="56" fill="#fff" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 80 }).toFile(path.join(dir, name));
  return `/uploads/demo/${name}`;
}

async function main() {
  // রোল
  const full = await db.role.upsert({ where: { name: "Full Access" }, create: { name: "Full Access", permissions: ["*"], isSystem: true }, update: {} });
  await db.role.upsert({
    where: { name: "Customer Care" },
    create: { name: "Customer Care", permissions: ["orders.view", "orders.edit", "customers.view", "blocklist.edit", "products.view"] },
    update: {},
  });

  // মালিকের অ্যাকাউন্ট
  if ((await db.user.count()) === 0) {
    const email = (process.env.ADMIN_EMAIL || "owner@example.com").toLowerCase();
    const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString("base64url") + "A1";
    await db.user.create({ data: { name: "Owner", email, passwordHash: await bcrypt.hash(password, 12), roleId: full.id } });
    console.log(`\n✅ অ্যাডমিন তৈরি হয়েছে\n   ইমেইল: ${email}\n   পাসওয়ার্ড: ${password}\n   (লগইনের পর পাসওয়ার্ড বদলে 2FA চালু করুন)\n`);
  } else if (process.env.ADMIN_RESET_PASSWORD && process.env.ADMIN_EMAIL) {
    // পাসওয়ার্ড ভুলে গেলে (Hostinger): Environment variables-এ ADMIN_EMAIL + ADMIN_RESET_PASSWORD দিয়ে
    // আবার ডিপ্লয় করুন — লক খুলে, 2FA বন্ধ করে নতুন পাসওয়ার্ড বসবে। কাজ শেষে ADMIN_RESET_PASSWORD মুছে দিন।
    const email = process.env.ADMIN_EMAIL.toLowerCase();
    const user = await db.user.findUnique({ where: { email } });
    if (!user) console.log(`⚠️ ${email} নামে কোনো অ্যাডমিন নেই — পাসওয়ার্ড রিসেট হয়নি`);
    else {
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash: await bcrypt.hash(process.env.ADMIN_RESET_PASSWORD, 12), failedAttempts: 0, lockedUntil: null, active: true, totpEnabled: false, totpSecret: null },
      });
      await db.session.deleteMany({ where: { userId: user.id } });
      console.log(`✅ ${email}-এর পাসওয়ার্ড রিসেট হয়েছে। এখন ADMIN_RESET_PASSWORD মুছে দিন।`);
    }
  }

  // ডেলিভারি জোন
  await zone("ঢাকা সিটি", 70, 0, [en("ঢাকা সিটি", "Dhaka City")]);
  await zone("ঢাকার পাশে (সাব-ঢাকা)", 100, 1, [en("সাভার", "Savar"), en("গাজীপুর", "Gazipur"), en("নারায়ণগঞ্জ", "Narayanganj"), en("নরসিংদী", "Narsingdi")]);
  await zone("ঢাকার বাইরে", 120, 2, OUTSIDE.map(([b, e]) => en(b, e)));

  // পেজ
  for (const p of PAGES) {
    await db.page.upsert({ where: { slug: p.slug }, create: { ...p, ...PAGES_EN[p.slug] }, update: {} });
  }
  // আগের ইনস্টলে পেজ থাকলে, শুধু ইংরেজি লেখা খালি থাকলে বসানো
  await fillEnglishPages(db);

  // শুরুর ক্যাটাগরি — শুধু একদম নতুন ইনস্টলে (ডিলিট করা ক্যাটাগরি আবার ফিরে আসবে না)
  if (!process.env.SEED_DEMO && (await db.category.count()) === 0) {
    const n = await addDefaultCategories(db);
    console.log(`✓ ${n}টি ডিফল্ট ক্যাটাগরি তৈরি হয়েছে`);
  }
  // শুরুর ১০টা স্লাইডার ব্যানার — শুধু যখন কোনো ব্যানারই নেই (নতুন ইনস্টল)
  if ((await db.banner.count()) === 0) {
    const n = await addStarterBanners(db);
    console.log(`✓ ${n}টি স্লাইডার ব্যানার তৈরি হয়েছে`);
  }

  if (process.env.SEED_DEMO && (await db.product.count()) === 0) {
    const c1 = await db.category.create({ data: { name: "পোশাক", slug: "clothing", icon: "shirt", sortOrder: 0, image: await placeholder("Clothing", "#0f766e") } });
    const c2 = await db.category.create({ data: { name: "এক্সেসরিজ", slug: "accessories", icon: "watch", sortOrder: 1, image: await placeholder("Accessories", "#7c3aed") } });
    const p1 = await db.product.create({
      data: {
        name: "প্রিমিয়াম কটন টি-শার্ট", nameEn: "Premium Cotton T-shirt", slug: "premium-cotton-tshirt", price: 650, compareAtPrice: 850, stock: 40, categoryId: c1.id, sortOrder: 0, featured: true,
        shortDescription: "১০০% কটন, আরামদায়ক ও টেকসই।",
        description: "<p>নরম ও আরামদায়ক কটন কাপড়ে তৈরি। প্রতিদিনের ব্যবহারের জন্য পারফেক্ট।</p><ul><li>কাপড়: ১০০% কটন</li><li>GSM: 180</li><li>ধোয়ার পরে রং নষ্ট হয় না</li></ul>",
        images: { create: [{ url: await placeholder("T-Shirt", "#111827"), sortOrder: 0 }, { url: await placeholder("T-Shirt Back", "#374151"), sortOrder: 1 }] },
        colors: { create: [
          { name: "কালো", hex: "#111111", image: await placeholder("Black", "#111111"), sortOrder: 0 },
          { name: "সাদা", hex: "#f5f5f5", image: await placeholder("White", "#9ca3af"), sortOrder: 1 },
          { name: "নেভি", hex: "#1e3a8a", image: await placeholder("Navy", "#1e3a8a"), sortOrder: 2 },
        ] },
        sizes: { create: [{ name: "M", sortOrder: 0 }, { name: "L", sortOrder: 1 }, { name: "XL", sortOrder: 2, priceDiff: 50 }] },
      },
    });
    const p2 = await db.product.create({
      data: {
        name: "লেদার ওয়ালেট", nameEn: "Leather Wallet", slug: "leather-wallet", price: 450, compareAtPrice: 600, stock: 25, categoryId: c2.id, sortOrder: 0,
        shortDescription: "খাঁটি চামড়ার স্লিম ওয়ালেট।",
        images: { create: [{ url: await placeholder("Wallet", "#92400e") }] },
      },
    });
    const p3 = await db.product.create({
      data: {
        name: "স্পোর্টস ক্যাপ", nameEn: "Sports Cap", slug: "sports-cap", price: 300, stock: 0, categoryId: c2.id, sortOrder: 1,
        images: { create: [{ url: await placeholder("Cap", "#be123c") }] },
      },
    });
    await db.productUpsell.create({ data: { productId: p1.id, upsellId: p2.id, offerType: "PERCENT", offerValue: 20 } });
    await db.productSuggestion.createMany({ data: [{ productId: p1.id, suggestedId: p2.id }, { productId: p1.id, suggestedId: p3.id }] });
    await db.review.createMany({ data: [
      { name: "রাকিব হাসান", rating: 5, text: "কাপড়ের মান খুবই ভালো, ডেলিভারিও দ্রুত পেয়েছি।" },
      { name: "সুমাইয়া আক্তার", rating: 5, text: "ছবির সাথে হুবহু মিল। আবার অর্ডার করব।" },
      { name: "তানভীর আহমেদ", rating: 4, text: "দাম অনুযায়ী দারুণ প্রোডাক্ট।" },
    ] });
    await db.coupon.create({ data: { code: "WELCOME10", type: "PERCENT", value: 10, minOrder: 500 } });
    console.log("✅ ডেমো প্রোডাক্ট যোগ হয়েছে");
  }
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
