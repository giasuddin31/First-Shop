"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import { importProducts, parseRows, type ImportResult } from "@/lib/product-import";

export type ImportState = (ImportResult & { fileName: string }) | { error: string } | null;

const MAX_ROWS = 3000;

/** অ্যাডমিন > প্রোডাক্ট > Excel থেকে ইমপোর্ট */
export async function importProductsAction(_: ImportState, form: FormData): Promise<ImportState> {
  const u = await requireAdmin("products.edit");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "একটা Excel (.xlsx) বা CSV ফাইল বাছাই করুন" };
  if (file.size > 3 * 1024 * 1024) return { error: "ফাইল ৩ MB-এর বেশি — ভাগ করে আপলোড করুন" };
  const name = file.name.toLowerCase();
  let rows: unknown[][];
  try {
    if (name.endsWith(".csv")) rows = parseCsv(await file.text());
    else if (name.endsWith(".xlsx")) {
      const { readSheet } = await import("read-excel-file/node");
      rows = (await readSheet(Buffer.from(await file.arrayBuffer()))) as unknown[][];
    } else return { error: "শুধু .xlsx বা .csv ফাইল চলবে (পুরোনো .xls হলে Excel-এ খুলে .xlsx হিসেবে সেভ করুন)" };
  } catch {
    return { error: "ফাইলটা পড়া যায়নি — ঠিক Excel/CSV ফাইল কিনা দেখুন" };
  }
  if (rows.length > MAX_ROWS + 5) return { error: `একবারে সর্বোচ্চ ${MAX_ROWS}টি সারি — ফাইল ভাগ করে আপলোড করুন` };
  const { items, errors, missing } = parseRows(rows);
  if (missing.length) return { error: `প্রথম সারিতে কলামের নাম পাওয়া যায়নি: ${missing.join(", ")}। নমুনা ফাইল দেখে নিন।` };
  if (!items.length) return { error: errors.length ? `কোনো সারি নেওয়া যায়নি — ${errors[0].message} (সারি ${errors[0].row})` : "ফাইলে কোনো প্রোডাক্ট নেই" };
  const res = await importProducts(db, items, u.name);
  revalidatePath("/", "layout");
  return { ...res, errors: [...errors, ...res.errors].sort((a, b) => a.row - b.row), fileName: file.name };
}
