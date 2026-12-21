import "server-only";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { slugify } from "./format";
import { moveStock, setStock } from "./stock";
import { saveRemoteImage } from "./uploads";

// Excel/CSV থেকে একসাথে অনেক প্রোডাক্ট — প্রথম সারিতে কলামের নাম (বাংলা বা ইংরেজি), কলামের ক্রম যেকোনো।
// একই ফাইল আবার আপলোড করলে নতুন প্রোডাক্ট তৈরি হয় না, আগেরটা আপডেট হয় (SKU, না থাকলে নাম + ইউনিট দিয়ে মেলানো)।
export const IMPORT_COLUMNS = [
  { key: "name", label: "নাম", aliases: ["name", "product", "product name", "প্রোডাক্ট", "প্রোডাক্টের নাম"], required: true, hint: "প্রোডাক্টের নাম" },
  { key: "price", label: "দাম", aliases: ["price", "sale price", "sale price (tk)", "price (bdt)", "বিক্রয় দাম"], required: true, hint: "বিক্রয় দাম (টাকা)" },
  { key: "mrp", label: "MRP", aliases: ["mrp", "old price", "old price (tk)", "old price (bdt)", "compare at price", "কাটা দাম", "আগের দাম"], hint: "কাটা দাম — খালি রাখা যায়" },
  { key: "cost", label: "কেনা দাম", aliases: ["cost", "cost price", "buying price"], hint: "শুধু অ্যাডমিন দেখবে, লাভের হিসাবে লাগে" },
  { key: "unit", label: "ইউনিট", aliases: ["unit", "পরিমাণ", "size/unit"], hint: "যেমন ১ কেজি, ৫০০ মিলি" },
  { key: "category", label: "মূল ক্যাটাগরি", aliases: ["category", "ক্যাটাগরি", "main category"], hint: "না থাকলে নতুন তৈরি হবে" },
  { key: "subcategory", label: "সাব-ক্যাটাগরি", aliases: ["subcategory", "sub category", "সাব ক্যাটাগরি"], hint: "মূল ক্যাটাগরির ভেতরে; না থাকলে তৈরি হবে" },
  { key: "stock", label: "স্টক", aliases: ["stock", "qty", "quantity", "পরিমাণ স্টক"], hint: "খালি রাখলে স্টক হিসাব বন্ধ থাকবে (সবসময় অর্ডার নেওয়া যাবে)" },
  { key: "points", label: "পয়েন্ট", aliases: ["points", "point"], hint: "কাস্টমার কত পয়েন্ট পাবে" },
  { key: "sku", label: "SKU", aliases: ["sku", "code", "কোড"], hint: "নিজের প্রোডাক্ট কোড — থাকলে এটা দিয়েই মেলানো হয়" },
  { key: "colors", label: "কালার", aliases: ["colors", "color", "রং"], hint: "কমা দিয়ে আলাদা: লাল, কালো" },
  { key: "sizes", label: "সাইজ", aliases: ["sizes", "size"], hint: "কমা দিয়ে আলাদা: M, L, XL" },
  { key: "short", label: "ছোট বিবরণ", aliases: ["short description", "description", "বিবরণ"], hint: "কার্ডে নামের নিচে এক লাইনে" },
  { key: "image", label: "ছবির লিংক", aliases: ["image", "image url", "ছবি"], hint: "ছবির লিংক (ঐচ্ছিক) — একাধিক হলে | দিয়ে আলাদা। লিংক থেকে ছবি নামিয়ে নিজের সাইটে রাখা হয়। কালারের সংখ্যার সমান ছবি দিলে ক্রম অনুযায়ী প্রতিটা কালারের ছবি হয়" },
  { key: "nameEn", label: "নাম (English)", aliases: ["name (english)", "english name", "name en", "ইংরেজি নাম"], hint: "সাইট ইংরেজিতে দেখলে এই নাম (ঐচ্ছিক — খালি হলে বাংলাটাই)" },
  { key: "unitEn", label: "ইউনিট (English)", aliases: ["unit (english)", "unit en"], hint: "ঐচ্ছিক — খালি হলে ৫ লিটার → 5 L নিজে থেকে" },
  { key: "shortEn", label: "ছোট বিবরণ (English)", aliases: ["short description (english)", "description (english)", "description en"], hint: "ঐচ্ছিক" },
  { key: "active", label: "চালু", aliases: ["active", "status", "অবস্থা"], hint: "হ্যাঁ / না (খালি = হ্যাঁ)" },
] as const;

type Key = (typeof IMPORT_COLUMNS)[number]["key"];
export type ImportRow = {
  row: number; name: string; price: number; mrp: number | null; cost: number | null; unit: string | null;
  category: string | null; subcategory: string | null; stock: number | null; points: number | null; sku: string | null;
  colors: string[]; sizes: string[]; short: string | null; images: string[]; active: boolean;
  nameEn?: string | null; unitEn?: string | null; shortEn?: string | null;
};
export type ImportResult = {
  created: number; updated: number; categoriesCreated: number; errors: { row: number; message: string }[]; total: number;
  /** কয়টা প্রোডাক্টে ছবি লাগানো হলো, মোট কয়টা ছবি, আর কোন লিংক নামানো যায়নি */
  imageProducts: number; imagesSaved: number; imageErrors: { row: number; name: string; url: string; message: string }[];
};
export type ImportOptions = { downloadImages?: boolean; saveImage?: (url: string) => Promise<string> };

/** ছবির ঘর থেকে লিংকগুলো আলাদা করে ( | ; নতুন লাইন, বা ফাঁকা জায়গার পরে নতুন http ) */
export function splitImageUrls(v: unknown): string[] {
  const out = String(v ?? "").split(/\s*[|;\n]\s*|\s+(?=https?:\/\/)/).map((x) => x.trim())
    .filter((u) => u.length <= 500 && (/^https?:\/\//i.test(u) || /^\/uploads\//.test(u) || /^\/[\w-]+\//.test(u)));
  return [...new Set(out)].slice(0, 12);
}

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const BN = "০১২৩৪৫৬৭৮৯";
/** "১,২৫০", "Tk 1250", "৳ ১২৫০.০০" → 1250 */
export function toNumber(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).replace(/[,৳\s]|tk|bdt|টাকা/gi, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const list = (v: unknown) => String(v ?? "").split(/[,،;|]/).map((x) => x.trim()).filter(Boolean).slice(0, 40);
const text = (v: unknown, max: number) => { const s = String(v ?? "").trim(); return s ? s.slice(0, max) : null; };

/** Excel/CSV-এর সারিগুলো যাচাই করে পরিষ্কার তালিকা বানায় */
export function parseRows(rows: unknown[][]): { items: ImportRow[]; errors: { row: number; message: string }[]; missing: string[] } {
  const errors: { row: number; message: string }[] = [];
  // প্রথম ৫ সারির মধ্যে যেখানে "নাম" আর "দাম" কলাম পাওয়া যায় সেটাই হেডার
  let h = -1;
  const idx = {} as Record<Key, number>;
  for (let r = 0; r < Math.min(5, rows.length) && h < 0; r++) {
    const cells = (rows[r] ?? []).map(norm);
    const found = {} as Record<Key, number>;
    for (const c of IMPORT_COLUMNS) {
      const i = cells.findIndex((x) => x === norm(c.label) || c.aliases.some((a) => x === norm(a)));
      if (i >= 0) found[c.key] = i;
    }
    if (found.name != null && found.price != null) { h = r; Object.assign(idx, found); }
  }
  if (h < 0) return { items: [], errors, missing: ["নাম", "দাম"] };

  const items: ImportRow[] = [];
  for (let r = h + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const get = (k: Key) => (idx[k] == null ? null : row[idx[k]]);
    if (row.every((c) => c == null || String(c).trim() === "")) continue;
    const line = r + 1;
    const name = text(get("name"), 200);
    const price = toNumber(get("price"));
    if (!name) { errors.push({ row: line, message: "নাম নেই" }); continue; }
    if (price == null || price < 0) { errors.push({ row: line, message: `"${name}" — দাম ঠিক নেই` }); continue; }
    const mrp = toNumber(get("mrp"));
    const act = norm(get("active"));
    items.push({
      row: line, name, price: Math.round(price),
      mrp: mrp != null && mrp > price ? Math.round(mrp) : null,
      cost: (() => { const c = toNumber(get("cost")); return c != null && c >= 0 ? Math.round(c) : null; })(),
      unit: text(get("unit"), 40),
      category: text(get("category"), 80),
      subcategory: text(get("subcategory"), 80),
      stock: (() => { const s = toNumber(get("stock")); return s == null ? null : Math.max(0, Math.round(s)); })(),
      points: (() => { const p = toNumber(get("points")); return p == null ? null : Math.min(Math.max(Math.round(p), 0), 100000); })(),
      sku: text(get("sku"), 60),
      colors: list(get("colors")),
      sizes: list(get("sizes")),
      short: text(get("short"), 300),
      images: splitImageUrls(get("image")),
      nameEn: text(get("nameEn"), 200),
      unitEn: text(get("unitEn"), 40),
      shortEn: text(get("shortEn"), 300),
      active: !["না", "no", "0", "false", "off", "বন্ধ", "inactive"].includes(act),
    });
  }
  return { items, errors, missing: [] };
}

// চেনা কালারের নাম থেকে সোয়াচের রং (না চিনলে খালি — অ্যাডমিন থেকে দেওয়া যায়)
const HEX: [RegExp, string][] = [
  [/^(কালো|black)$/i, "#111827"], [/^(সাদা|white)$/i, "#ffffff"], [/^(ধূসর|ছাই|gr[ae]y)$/i, "#9ca3af"], [/^(খাকি|khaki)$/i, "#c3b091"],
  [/^(লাল|red)$/i, "#dc2626"], [/^(নীল|blue)$/i, "#2563eb"], [/^(নেভি|নেভি ব্লু|navy)$/i, "#1e3a8a"], [/^(সবুজ|green)$/i, "#16a34a"],
  [/^(হলুদ|yellow)$/i, "#facc15"], [/^(গোলাপি|pink)$/i, "#ec4899"], [/^(বাদামি|brown)$/i, "#92400e"], [/^(কমলা|orange)$/i, "#f97316"],
  [/^(বেগুনি|purple)$/i, "#7c3aed"], [/^(মেরুন|maroon)$/i, "#7f1d1d"], [/^(অফ ?হোয়াইট|off ?white|ক্রিম|cream)$/i, "#f5f0e1"],
];
const colorHex = (name: string) => HEX.find(([re]) => re.test(name.trim()))?.[1] ?? null;

type Db = PrismaClient | Prisma.TransactionClient;

// নতুন মূল ক্যাটাগরির আইকন আন্দাজ — নামের শব্দ মিললে (পরে অ্যাডমিন থেকে বদলানো যায়)
const ICON_GUESS: [RegExp, string][] = [
  [/ঔষধ|ওষুধ|medicine|pharma/i, "pill"], [/বই|book/i, "book"], [/মোবাইল|phone/i, "smartphone"], [/ইলেকট্র|electronic/i, "cpu"],
  [/পোশাক|ফ্যাশন|fashion|cloth/i, "shirt"], [/জুতা|shoe/i, "footprints"], [/খেলনা|toy/i, "toys"], [/গিফট|gift/i, "gift"],
  [/স্বাস্থ্য|health|মেডিকেল/i, "medical"], [/শিশু|baby/i, "baby"], [/রান্না|kitchen/i, "kitchen"], [/পরিষ্কার|clean/i, "cleaning"],
  [/গ্রোসারি|grocery|বাজার/i, "basket"], [/খাবার|food|ফুড/i, "food"], [/পানীয়|drink|beverage/i, "drink"], [/বিউটি|কসমেটিক|beauty/i, "heart"],
  [/স্টেশনারি|stationery/i, "stationery"], [/টুলস|tool|হার্ডওয়্যার/i, "tools"], [/ঘর|home|ফার্নিচার/i, "home"], [/পোষা|pet/i, "pet"],
];
const guessIcon = (name: string) => ICON_GUESS.find(([re]) => re.test(name))?.[1] ?? null;

async function findOrCreateCategory(tx: Db, name: string, parentId: string | null, made: { n: number }) {
  const ex = await tx.category.findFirst({ where: { parentId, name } });
  if (ex) return ex.id;
  let slug = slugify(name);
  for (let i = 2; await tx.category.findUnique({ where: { slug } }); i++) slug = `${slugify(name)}-${i}`;
  const last = await tx.category.findFirst({ where: { parentId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  made.n++;
  return (await tx.category.create({ data: { name, slug, parentId, sortOrder: (last?.sortOrder ?? -1) + 1, icon: parentId ? null : guessIcon(name) } })).id;
}

/** তালিকার প্রোডাক্টগুলো সেভ করে — আগে থাকলে আপডেট, না থাকলে নতুন */
export async function importProducts(db: PrismaClient, items: ImportRow[], userName: string, opts: ImportOptions = {}): Promise<ImportResult> {
  const res: ImportResult = { created: 0, updated: 0, categoriesCreated: 0, errors: [], total: items.length, imageProducts: 0, imagesSaved: 0, imageErrors: [] };
  const saveImage = opts.saveImage ?? saveRemoteImage;
  const downloaded = new Map<string, string>(); // একই লিংক দুবার নামানো হয় না
  const made = { n: 0 };
  const catCache = new Map<string, string | null>();
  for (const it of items) {
    let saved: { id: string; hasImages: boolean } | null = null;
    try {
      saved = await db.$transaction(async (tx) => {
        // ক্যাটাগরি: "মূল" আর "সাব" নাম দিয়ে খোঁজা, না থাকলে তৈরি
        let categoryId: string | null = null;
        if (it.category) {
          const key = `${it.category}\u0000${it.subcategory ?? ""}`;
          if (catCache.has(key)) categoryId = catCache.get(key)!;
          else {
            const root = await findOrCreateCategory(tx, it.category, null, made);
            categoryId = it.subcategory ? await findOrCreateCategory(tx, it.subcategory, root, made) : root;
            catCache.set(key, categoryId);
          }
        }
        const baseSlug = slugify(it.unit ? `${it.name} ${it.unit}` : it.name);
        const existing = it.sku
          ? await tx.product.findFirst({ where: { sku: it.sku }, select: { id: true, stock: true, trackStock: true, variantStock: true, _count: { select: { images: true } } } })
          : await tx.product.findUnique({ where: { slug: baseSlug }, select: { id: true, stock: true, trackStock: true, variantStock: true, _count: { select: { images: true } } } });

        const data = {
          name: it.name, price: it.price, compareAtPrice: it.mrp, unit: it.unit, active: it.active,
          ...(it.cost != null ? { costPrice: it.cost } : {}),
          ...(it.points != null ? { points: it.points } : {}),
          ...(it.short ? { shortDescription: it.short } : {}),
          ...(it.nameEn ? { nameEn: it.nameEn } : {}),
          ...(it.unitEn ? { unitEn: it.unitEn } : {}),
          ...(it.shortEn ? { shortDescriptionEn: it.shortEn } : {}),
          ...(it.sku ? { sku: it.sku } : {}),
          ...(it.category ? { categoryId } : {}),
        };
        let id: string;
        if (existing) {
          id = existing.id;
          await tx.product.update({ where: { id }, data: it.stock != null ? { ...data, trackStock: true } : data });
          // কালার/সাইজ অনুযায়ী স্টক রাখা প্রোডাক্টে Excel-এর মোট স্টক বসে না (প্রোডাক্ট পেজ থেকে বদলাতে হয়)
          if (it.stock != null && !existing.variantStock) await setStock(tx, id, it.stock, "ADJUST", { note: "Excel ইমপোর্ট", userName });
          res.updated++;
        } else {
          let slug = baseSlug;
          for (let i = 2; await tx.product.findUnique({ where: { slug } }); i++) slug = `${baseSlug}-${i}`;
          const last = await tx.product.findFirst({ where: { categoryId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
          const p = await tx.product.create({
            data: {
              ...data, slug, categoryId, stock: 0, trackStock: it.stock != null, sortOrder: (last?.sortOrder ?? -1) + 1,
            },
          });
          id = p.id;
          if (it.stock) await moveStock(tx, id, it.stock, "RESTOCK", { note: "Excel ইমপোর্ট — শুরুর স্টক", userName });
          res.created++;
        }
        // কালার/সাইজ দেওয়া থাকলে পুরো তালিকা বদলায় (খালি থাকলে আগেরটা থাকে)
        // কালার/সাইজ অনুযায়ী স্টক রাখা প্রোডাক্টে তালিকা বদলানো হয় না — বদলালে ভ্যারিয়েন্টের স্টক হারিয়ে যেত
        const keepVariants = !!existing?.variantStock;
        if (it.colors.length && !keepVariants) {
          await tx.productColor.deleteMany({ where: { productId: id } });
          await tx.productColor.createMany({ data: it.colors.map((name, i) => ({ productId: id, name: name.slice(0, 60), hex: colorHex(name), sortOrder: i })) });
        }
        if (it.sizes.length && !keepVariants) {
          await tx.productSize.deleteMany({ where: { productId: id } });
          await tx.productSize.createMany({ data: it.sizes.map((name, i) => ({ productId: id, name: name.slice(0, 30), priceDiff: 0, sortOrder: i })) });
        }
        return { id, hasImages: !!existing?._count.images };
      });
    } catch (e) {
      res.errors.push({ row: it.row, message: `"${it.name}" — ${(e as Error).message.split("\n").pop()?.slice(0, 160)}` });
    }
    // ছবি: প্রোডাক্টে আগে থেকে ছবি না থাকলেই যোগ হয় (তাই আবার ইমপোর্ট করলে ডুপ্লিকেট হয় না, অ্যাডমিনের দেওয়া ছবিও বদলায় না)
    if (saved && !saved.hasImages && it.images.length) await attachImages(db, saved.id, it, opts.downloadImages !== false, saveImage, downloaded, res);
  }
  res.categoriesCreated = made.n;
  return res;
}

async function attachImages(
  db: PrismaClient, productId: string, it: ImportRow, download: boolean, saveImage: (url: string) => Promise<string>,
  downloaded: Map<string, string>, res: ImportResult,
) {
  const urls: (string | null)[] = [];
  for (const src of it.images) {
    if (src.startsWith("/")) { urls.push(src); continue; } // নিজের সাইটের ছবি
    if (!download) { urls.push(null); continue; }
    try {
      let local = downloaded.get(src);
      if (!local) { local = await saveImage(src); downloaded.set(src, local); }
      urls.push(local);
    } catch (e) {
      urls.push(null);
      res.imageErrors.push({ row: it.row, name: it.name, url: src, message: (e as Error).message.slice(0, 120) });
    }
  }
  const ok = urls.filter((u): u is string => !!u);
  if (!ok.length) return;
  await db.productImage.createMany({ data: ok.map((url, i) => ({ productId, url, alt: it.name.slice(0, 120), sortOrder: i })) });
  // কালারের সংখ্যার সমান ছবি থাকলে প্রতিটা কালারে ক্রম অনুযায়ী ছবি (কালারে ক্লিক করলে সেই ছবি দেখায়)
  if (it.colors.length > 1 && it.colors.length === it.images.length) {
    const colors = await db.productColor.findMany({ where: { productId }, orderBy: { sortOrder: "asc" }, select: { id: true } });
    for (let i = 0; i < colors.length && i < urls.length; i++) {
      if (urls[i]) await db.productColor.update({ where: { id: colors[i].id }, data: { image: urls[i] } });
    }
  }
  res.imageProducts++;
  res.imagesSaved += ok.length;
}
