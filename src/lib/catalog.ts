import "server-only";
import { db } from "./db";

export const cardSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  compareAtPrice: true,
  unit: true,
  points: true,
  shortDescription: true,
  trackStock: true,
  stock: true,
  allowBackorder: true,
  images: { orderBy: { sortOrder: "asc" as const }, take: 2, select: { url: true, alt: true } },
  _count: { select: { colors: true, sizes: true } },
};

export type CardProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  unit: string | null;
  points: number;
  shortDescription: string | null;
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
  return db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { name: true, slug: true, image: true, icon: true, id: true } });
}

export type CategoryNode = { id: string; name: string; slug: string; icon: string | null; image: string | null; children: CategoryNode[] };

/** সাইডবারের জন্য ক্যাটাগরি গাছ (মূল → সাব) */
export async function categoryTree(): Promise<CategoryNode[]> {
  const all = await db.category.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, slug: true, icon: true, image: true, parentId: true },
  });
  const byId = new Map(all.map((c) => [c.id, { id: c.id, name: c.name, slug: c.slug, icon: c.icon, image: c.image, children: [] as CategoryNode[] }]));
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
