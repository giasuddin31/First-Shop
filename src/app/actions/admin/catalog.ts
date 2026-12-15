"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { uniqueSlug } from "./products";

export async function saveCategory(form: FormData) {
  await requireAdmin("categories.edit");
  const id = String(form.get("id") || "") || undefined;
  const s = (k: string) => String(form.get(k) || "").trim() || null;
  const name = s("name");
  if (!name) redirect("/admin/categories?error=" + encodeURIComponent("নাম দিন"));
  const data = {
    name: name!, slug: await uniqueSlug(s("slug") || name!, "category", id),
    description: s("description"), image: s("image"), active: form.get("active") === "on",
    seoTitle: s("seoTitle"), seoDescription: s("seoDescription"),
  };
  if (id) await db.category.update({ where: { id }, data });
  else {
    const last = await db.category.findFirst({ orderBy: { sortOrder: "desc" } });
    await db.category.create({ data: { ...data, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  }
  revalidatePath("/", "layout");
  redirect(id ? `/admin/categories/${id}?saved=1` : "/admin/categories?saved=1");
}

export async function deleteCategory(form: FormData) {
  await requireAdmin("categories.edit");
  await db.category.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/", "layout");
  redirect("/admin/categories?deleted=1");
}

export async function reorderCategories(ids: string[]) {
  await requireAdmin("categories.edit");
  await db.$transaction(ids.slice(0, 500).map((id, i) => db.category.update({ where: { id }, data: { sortOrder: i } })));
  revalidatePath("/", "layout");
}

/** ক্যাটাগরির ভেতরে প্রোডাক্টের ম্যানুয়াল সিরিয়াল */
export async function reorderProducts(ids: string[]) {
  await requireAdmin("categories.edit");
  await db.$transaction(ids.slice(0, 1000).map((id, i) => db.product.update({ where: { id }, data: { sortOrder: i } })));
  revalidatePath("/", "layout");
}
