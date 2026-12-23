import "server-only";
import { isDeepStrictEqual } from "node:util";
import { db } from "./db";
import { DEFAULT_SETTINGS, getSettings, type SettingKey, type Settings } from "./settings";
import { can, type Permission } from "./permissions";
import type { Prisma } from "@/generated/prisma/client";

/**
 * খসড়া (draft) → "আপডেট" (publish)
 *
 * হোমপেজের সেটিংস, ব্যানার ও রিভিউ অ্যাডমিনে সেভ করলে লাইভ টেবিলে হাত পড়ে না — Setting টেবিলে
 * "draft:<নাম>" সারিতে জমা থাকে। সাইট এই সারিগুলো পড়েই না, তাই "আপডেট" না চাপা পর্যন্ত হুবহু আগের মতো থাকে।
 * publish() এক ট্রানজ্যাকশনে সব লাইভে বসায়: হয় সবটা, নয়তো কিছুই না।
 */
export const DRAFT_PARTS = {
  theme: { label: "কালার থিম", perm: "settings.edit" },
  general: { label: "সাইট ও যোগাযোগ", perm: "settings.edit" },
  home: { label: "হোমপেজের সেকশন", perm: "content.edit" },
  footer: { label: "ফুটার", perm: "content.edit" },
  banners: { label: "ব্যানার", perm: "content.edit" },
  reviews: { label: "রিভিউ", perm: "content.edit" },
} as const satisfies Record<string, { label: string; perm: Permission }>;

export type DraftPart = keyof typeof DRAFT_PARTS;
type DraftSettingKey = Extract<DraftPart, SettingKey>;
type ListPart = Exclude<DraftPart, SettingKey>;

const PARTS = Object.keys(DRAFT_PARTS) as DraftPart[];
const rowKey = (p: DraftPart) => `draft:${p}`;

export const isDraftSetting = (k: SettingKey): k is DraftSettingKey => k in DRAFT_PARTS;
export const allowedParts = (perms: string[]) => PARTS.filter((p) => can(perms, DRAFT_PARTS[p].perm));

async function readRow<T>(part: DraftPart): Promise<T | null> {
  const row = await db.setting.findUnique({ where: { key: rowKey(part) } });
  return (row?.value as T | undefined) ?? null;
}

async function writeRow(part: DraftPart, value: object | null) {
  const key = rowKey(part);
  if (!value) await db.setting.deleteMany({ where: { key } });
  else await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/** কোন কোন অংশের খসড়া "আপডেট"-এর অপেক্ষায় */
export async function pendingParts(perms: string[]): Promise<DraftPart[]> {
  const allowed = allowedParts(perms);
  if (!allowed.length) return [];
  const rows = await db.setting.findMany({ where: { key: { in: allowed.map(rowKey) } }, select: { key: true } });
  return allowed.filter((p) => rows.some((r) => r.key === rowKey(p)));
}

// ───────────── সেটিংস ─────────────

/** লাইভ সেটিংসের উপর খসড়ার বদল বসিয়ে — শুধু অ্যাডমিন ফর্ম ও প্রিভিউর জন্য */
export async function getDraftSettings<K extends DraftSettingKey>(...keys: K[]): Promise<Pick<Settings, K>> {
  const [live, rows] = await Promise.all([
    getSettings(...keys),
    db.setting.findMany({ where: { key: { in: keys.map(rowKey) } } }),
  ]);
  return Object.fromEntries(
    keys.map((k) => [k, { ...live[k], ...((rows.find((r) => r.key === rowKey(k))?.value as object) ?? {}) }]),
  ) as Pick<Settings, K>;
}

/** ব্রাউজার রং ছোট হাতের অক্ষরে আর নতুন লাইন \r\n-এ পাঠায় — এগুলোকে "বদল" ধরা হবে না */
const norm = (v: unknown) =>
  typeof v !== "string" ? v : /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : v.replace(/\r\n/g, "\n");

/** শুধু লাইভ থেকে আলাদা ঘরগুলো জমা রাখে। কিছু অপেক্ষায় থাকলে true */
export async function saveSettingDraft<K extends DraftSettingKey>(key: K, value: Partial<Settings[K]>): Promise<boolean> {
  const [live, old] = await Promise.all([getSettings(key), readRow<object>(key)]);
  const base = live[key] as Record<string, unknown>;
  const changed = Object.entries({ ...old, ...value }).filter(([k, v]) => !isDeepStrictEqual(norm(v), norm(base[k])));
  await writeRow(key, changed.length ? Object.fromEntries(changed) : null);
  return changed.length > 0;
}

// ───────────── ব্যানার ও রিভিউ ─────────────

const bannerSelect = {
  id: true, title: true, titleEn: true, subtitle: true, subtitleEn: true, image: true, mobileImage: true, imageEn: true, mobileImageEn: true,
  link: true, buttonText: true, buttonTextEn: true, placement: true, overlay: true, active: true,
} satisfies Prisma.BannerSelect;
const reviewSelect = {
  id: true, name: true, rating: true, text: true, image: true, productId: true, active: true, showHome: true,
} satisfies Prisma.ReviewSelect;

export type BannerRow = Prisma.BannerGetPayload<{ select: typeof bannerSelect }>;
export type ReviewRow = Prisma.ReviewGetPayload<{ select: typeof reviewSelect }>;
type ListDraft<T> = { items: T[]; deleted: string[] };

const liveBanners = () => db.banner.findMany({ orderBy: { sortOrder: "asc" }, select: bannerSelect });
const liveReviews = () => db.review.findMany({ orderBy: { sortOrder: "asc" }, select: reviewSelect });

/** খসড়ার পরে অন্য কোনোভাবে লাইভে যোগ হওয়া সারি হারায় না — শেষে বসে */
function overlay<T extends { id: string }>(live: T[], d: ListDraft<T> | null): T[] {
  if (!d) return live;
  const known = new Set([...d.items.map((x) => x.id), ...d.deleted]);
  return [...d.items, ...live.filter((x) => !known.has(x.id))];
}

export async function getDraftBanners() {
  const [live, d] = await Promise.all([liveBanners(), readRow<ListDraft<BannerRow>>("banners")]);
  return overlay(live, d);
}
export async function getDraftReviews() {
  const [live, d] = await Promise.all([liveReviews(), readRow<ListDraft<ReviewRow>>("reviews")]);
  return overlay(live, d);
}

async function saveList<T extends { id: string }>(part: ListPart, live: T[], items: T[]): Promise<boolean> {
  const same = isDeepStrictEqual(live, items);
  const keep = new Set(items.map((x) => x.id));
  await writeRow(part, same ? null : { items, deleted: live.filter((x) => !keep.has(x.id)).map((x) => x.id) });
  return !same;
}
export const saveBannersDraft = async (items: BannerRow[]) => saveList("banners", await liveBanners(), items);
export const saveReviewsDraft = async (items: ReviewRow[]) => saveList("reviews", await liveReviews(), items);

// ───────────── আপডেট / বাতিল ─────────────

/** খসড়া লাইভে বসায় — মাঝপথে সমস্যা হলে কিছুই বদলায় না, খসড়াও থেকে যায় */
export async function publishDrafts(parts: DraftPart[]) {
  await db.$transaction(async (tx) => {
    const rows = await tx.setting.findMany({ where: { key: { in: parts.map(rowKey) } } });
    for (const part of parts) {
      const row = rows.find((r) => r.key === rowKey(part));
      if (!row) continue;
      if (part === "banners") {
        const d = row.value as unknown as ListDraft<BannerRow>;
        await tx.banner.deleteMany({ where: { id: { in: d.deleted } } });
        for (const [sortOrder, { id, ...data }] of d.items.entries())
          await tx.banner.upsert({ where: { id }, create: { id, ...data, sortOrder }, update: { ...data, sortOrder } });
      } else if (part === "reviews") {
        const d = row.value as unknown as ListDraft<ReviewRow>;
        await tx.review.deleteMany({ where: { id: { in: d.deleted } } });
        // খসড়ার পরে প্রোডাক্ট ডিলিট হয়ে থাকলে রিভিউটা প্রোডাক্ট ছাড়াই থাকবে
        const ids = d.items.map((x) => x.productId).filter((x) => x !== null);
        const found = new Set((await tx.product.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((p) => p.id));
        for (const [sortOrder, { id, ...rest }] of d.items.entries()) {
          const data = { ...rest, productId: rest.productId && found.has(rest.productId) ? rest.productId : null, sortOrder };
          await tx.review.upsert({ where: { id }, create: { id, ...data }, update: data });
        }
      } else {
        const live = await tx.setting.findUnique({ where: { key: part } });
        const value = { ...DEFAULT_SETTINGS[part], ...((live?.value as object) ?? {}), ...(row.value as object) };
        await tx.setting.upsert({ where: { key: part }, create: { key: part, value }, update: { value } });
      }
      await tx.setting.deleteMany({ where: { key: row.key } });
    }
  }, { timeout: 30_000 });
}

export async function discardDrafts(parts: DraftPart[]) {
  await db.setting.deleteMany({ where: { key: { in: parts.map(rowKey) } } });
}
