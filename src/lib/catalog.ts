import "server-only";
import { db } from "./db";

export const cardSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  compareAtPrice: true,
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
  trackStock: boolean;
  stock: number;
  allowBackorder: boolean;
  images: { url: string; alt: string | null }[];
  _count: { colors: number; sizes: number };
};

export function inStock(p: { trackStock: boolean; stock: number; allowBackorder: boolean }) {
  return !p.trackStock || p.allowBackorder || p.stock > 0;
}

export function navCategories() {
  return db.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { name: true, slug: true, image: true, id: true } });
}
