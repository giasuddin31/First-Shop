import "server-only";
import { db } from "./db";

export const cardSelect = {
  id: true,
  name: true,
  nameEn: true,
  slug: true,
  price: true,
  compareAtPrice: true,
  unit: true,
  unitEn: true,
  points: true,
  shortDescription: true,
  shortDescriptionEn: true,
  trackStock: true,
  stock: true,
  allowBackorder: true,
  images: { orderBy: { sortOrder: "asc" as const }, take: 2, select: { url: true, alt: true } },
  _count: { select: { colors: true, sizes: true } },
};

export type CardProduct = {
  id: string;
  name: string;
  nameEn?: string | null;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  unit: string | null;
  unitEn?: string | null;
  points: number;
  shortDescription: string | null;
  shortDescriptionEn?: string | null;
  trackStock: boolean;
  stock: number;
  allowBackorder: boolean;
  images: { url: string; alt: string | null }[];
  _count: { colors: number; sizes: number };
};

export function inStock(p: { trackStock: boolean; stock: number; allowBackorder: boolean }) {
  return !p.trackStock || p.allowBackorder || p.stock > 0;
}

/** মূল ক্যাটাগরিগুলো (সাব-ক্যাটাগরি বাদে) — মেনু, হোমপেজ, ফুটার */
export function navCategories() {
  return db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { name: true, nameEn: true, slug: true, image: true, icon: true, id: true } });
}

export type CategoryNode = { id: string; name: string; nameEn?: string | null; slug: string; icon: string | null; image: string | null; children: CategoryNode[] };

/** সাইডবারের জন্য ক্যাটাগরি গাছ (মূল → সাব) */
export async function categoryTree(): Promise<CategoryNode[]> {
  const all = await db.category.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, nameEn: true, slug: true, icon: true, image: true, parentId: true },
  });
  const byId = new Map(all.map((c) => [c.id, { id: c.id, name: c.name, nameEn: c.nameEn, slug: c.slug, icon: c.icon, image: c.image, children: [] as CategoryNode[] }]));
  const roots: CategoryNode[] = [];
  for (const c of all) {
    const node = byId.get(c.id)!;
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    // আইকন/ছবি ছাড়া সাব-ক্যাটাগরি মূল ক্যাটাগরির আইকন দেখায়
    if (parent) parent.children.push(node.icon || node.image ? node : { ...node, icon: parent.icon });
    else if (!c.parentId) roots.push(node);
  }
  return roots;
}

/** একটা ক্যাটাগরি ও তার সব সাব-ক্যাটাগরির id (ক্যাটাগরি পেজে সাব-ক্যাটাগরির প্রোডাক্টও দেখাতে) */
export async function categoryWithDescendants(id: string): Promise<string[]> {
  const all = await db.category.findMany({ where: { active: true }, select: { id: true, parentId: true } });
  const out = [id];
  for (let i = 0; i < out.length; i++) for (const c of all) if (c.parentId === out[i] && !out.includes(c.id)) out.push(c.id);
  return out;
}

/**
 * কাস্টমার যে প্রোডাক্ট দেখছে/কিনছে তার সাথে সাজেস্টেড প্রোডাক্ট:
 * আগে অ্যাডমিনের বাছাই করা "সাজেস্টেড", তারপর একই ক্যাটাগরির, তারপর একই মূল ক্যাটাগরির, শেষে নতুন প্রোডাক্ট।
 * যেগুলো দেখা/কার্টে আছে সেগুলো বাদ।
 */
export async function suggestFor(productIds: string[], limit = 10): Promise<CardProduct[]> {
  const ids = [...new Set(productIds)].slice(0, 30);
  const out: CardProduct[] = [];
  const seen = new Set(ids);
  const push = (list: (CardProduct & { active?: boolean })[]) => {
    for (const x of list) if (out.length < limit && !seen.has(x.id) && x.active !== false) { seen.add(x.id); out.push(x); }
  };
  if (!ids.length) return out;
  const base = await db.product.findMany({
    where: { id: { in: ids } },
    select: {
      categoryId: true, category: { select: { parentId: true } },
      suggested: { orderBy: { sortOrder: "asc" }, select: { suggested: { select: { ...cardSelect, active: true } } } },
    },
  });
  push(base.flatMap((b) => b.suggested.map((s) => s.suggested)));
  const cats = [...new Set(base.map((b) => b.categoryId).filter((c): c is string => !!c))];
  if (out.length < limit && cats.length) {
    push(await db.product.findMany({ where: { active: true, categoryId: { in: cats }, id: { notIn: [...seen] } }, orderBy: { sortOrder: "asc" }, take: limit, select: cardSelect }));
  }
  const parents = [...new Set(base.map((b) => b.category?.parentId).filter((c): c is string => !!c))];
  if (out.length < limit && (parents.length || cats.length)) {
    push(await db.product.findMany({
      where: { active: true, id: { notIn: [...seen] }, category: { OR: [{ parentId: { in: [...parents, ...cats] } }, { id: { in: parents } }] } },
      orderBy: { sortOrder: "asc" }, take: limit, select: cardSelect,
    }));
  }
  if (out.length < Math.min(limit, 5)) {
    push(await db.product.findMany({ where: { active: true, id: { notIn: [...seen] } }, orderBy: { createdAt: "desc" }, take: limit, select: cardSelect }));
  }
  // স্টকে নেই এমনগুলো শেষে
  return out.sort((a, b) => Number(!inStock(a)) - Number(!inStock(b)));
}
