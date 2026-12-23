// খসড়া → আপডেট: "আপডেট" না চাপা পর্যন্ত লাইভে কিছু বদলায় না। লোকাল ডাটাবেস লাগে, শেষে আগের অবস্থায় ফেরায়।
import "dotenv/config";
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { getSetting } from "../src/lib/settings";
import {
  discardDrafts, getDraftBanners, getDraftReviews, getDraftSettings, pendingParts, publishDrafts,
  saveBannersDraft, saveReviewsDraft, saveSettingDraft, type DraftPart,
} from "../src/lib/draft";

const ALL: DraftPart[] = ["theme", "general", "home", "footer", "banners", "reviews"];
const KEYS = [...ALL, ...ALL.map((p) => `draft:${p}`)];
const tag = "zz-draft-" + Date.now().toString(36);
let settings: { key: string; value: unknown }[];
let banners: { id: string; sortOrder: number }[];
let reviews: { id: string; sortOrder: number }[];

before(async () => {
  settings = await db.setting.findMany({ where: { key: { in: KEYS } } });
  banners = await db.banner.findMany({ select: { id: true, sortOrder: true } });
  reviews = await db.review.findMany({ select: { id: true, sortOrder: true } });
});
beforeEach(() => discardDrafts(ALL));
after(async () => {
  await db.setting.deleteMany({ where: { key: { in: KEYS } } });
  for (const { key, value } of settings) await db.setting.create({ data: { key, value: value as object } });
  await db.banner.deleteMany({ where: { image: { startsWith: tag } } });
  await db.review.deleteMany({ where: { name: { startsWith: tag } } });
  await db.product.deleteMany({ where: { slug: { startsWith: tag } } });
  for (const { id, sortOrder } of banners) await db.banner.updateMany({ where: { id }, data: { sortOrder } });
  for (const { id, sortOrder } of reviews) await db.review.updateMany({ where: { id }, data: { sortOrder } });
  await db.$disconnect();
});

const banner = (n: string) => ({
  id: `${tag}-${n}`, image: `${tag}-${n}.webp`, title: n, titleEn: null, subtitle: null, subtitleEn: null, mobileImage: null, imageEn: null,
  mobileImageEn: null, link: null, buttonText: null, buttonTextEn: null, placement: "hero", overlay: false, active: false,
});

test("থিম: খসড়ায় থাকলে লাইভ বদলায় না, আপডেটে বদলায়, বাতিলে মুছে যায়", async () => {
  const before = await getSetting("theme");
  const pick = before.id === "royal" ? "teal" : "royal";
  assert.equal(await saveSettingDraft("theme", { id: pick }), true);
  assert.deepEqual(await getSetting("theme"), before);
  assert.equal((await getDraftSettings("theme")).theme.id, pick);
  assert.deepEqual(await pendingParts(["*"]), ["theme"]);
  assert.deepEqual(await pendingParts(["content.edit"]), [], "পারমিশন না থাকলে দেখায় না");

  await discardDrafts(["theme"]);
  await publishDrafts(ALL);
  assert.deepEqual(await getSetting("theme"), before);

  await saveSettingDraft("theme", { id: pick });
  await publishDrafts(ALL);
  assert.equal((await getSetting("theme")).id, pick);
  assert.deepEqual(await pendingParts(["*"]), []);
});

test("সেটিংস: আগের মানে ফিরলে বা শুধু রঙের অক্ষর বড়-ছোট হলে খসড়া থাকে না", async () => {
  const live = await getSetting("general");
  assert.equal(await saveSettingDraft("general", { primaryColor: live.primaryColor.toLowerCase() }), false);
  assert.equal(await saveSettingDraft("general", { tagline: tag }), true);
  assert.equal(await saveSettingDraft("general", { tagline: live.tagline }), false);
  assert.deepEqual(await pendingParts(["*"]), []);
});

test("ব্যানার: যোগ, ক্রম ও ডিলিট আপডেটের পরে লাইভ হয়; মাঝে যোগ হওয়া ব্যানার হারায় না", async () => {
  await db.banner.create({ data: { ...banner("old"), sortOrder: 900 } });
  const start = await getDraftBanners();
  await saveBannersDraft([banner("new"), ...start.filter((b) => b.id !== banner("old").id)]);
  assert.equal(await db.banner.count({ where: { id: banner("new").id } }), 0);
  assert.equal(await db.banner.count({ where: { id: banner("old").id } }), 1);
  await db.banner.create({ data: { ...banner("later"), sortOrder: 901 } });

  const draft = await getDraftBanners();
  await publishDrafts(ALL);
  const live = await db.banner.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true } });
  assert.deepEqual(live.map((b) => b.id), draft.map((b) => b.id));
  assert.equal(live[0].id, banner("new").id);
  assert.equal(live.at(-1)!.id, banner("later").id);
  assert.ok(!live.some((b) => b.id === banner("old").id));
});

test("রিভিউ: খসড়ার পরে প্রোডাক্ট ডিলিট হলেও আপডেট আটকায় না", async () => {
  const p = await db.product.create({ data: { name: tag, slug: tag, price: 10, stock: 1 } });
  const row = { id: `${tag}-r`, name: `${tag} রহিম`, rating: 5, text: "ভালো", image: null, productId: p.id, active: false, showHome: false };
  await saveReviewsDraft([...(await getDraftReviews()), row]);
  await db.product.delete({ where: { id: p.id } });
  await publishDrafts(ALL);
  assert.equal((await db.review.findUniqueOrThrow({ where: { id: row.id } })).productId, null);
});

test("আপডেট মাঝপথে ব্যর্থ হলে লাইভে কিছুই বদলায় না, খসড়া থেকে যায়", async () => {
  const before = await getSetting("theme");
  await saveSettingDraft("theme", { id: before.id === "pink" ? "sky" : "pink" });
  await saveBannersDraft([...(await getDraftBanners()), { ...banner("bad"), title: "x".repeat(500) }]);
  await assert.rejects(publishDrafts(ALL));
  assert.deepEqual(await getSetting("theme"), before);
  assert.deepEqual(await pendingParts(["*"]), ["theme", "banners"]);
});
