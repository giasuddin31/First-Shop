/**
 * Excel/CSV থেকে প্রোডাক্ট ইমপোর্ট (অ্যাডমিন > প্রোডাক্ট > Excel থেকে ইমপোর্ট — একই কাজ, সার্ভার থেকে)
 * চালান: npm run import:products -- data/nitto-songsar-products.xlsx
 */
import "dotenv/config";
import fs from "node:fs/promises";
import { readSheet } from "read-excel-file/node";
import { db } from "../src/lib/db";
import { parseCsv } from "../src/lib/csv";
import { importProducts, parseRows } from "../src/lib/product-import";

const file = process.argv[2];
if (!file) {
  console.error("ফাইলের পথ দিন: npm run import:products -- products.xlsx");
  process.exit(1);
}
const rows = file.toLowerCase().endsWith(".csv") ? parseCsv(await fs.readFile(file, "utf8")) : ((await readSheet(file)) as unknown[][]);
const { items, errors, missing } = parseRows(rows);
if (missing.length) {
  console.error("কলাম পাওয়া যায়নি:", missing.join(", "));
  process.exit(1);
}
const res = await importProducts(db, items, "Excel import");
console.log(`✓ নতুন ${res.created}, আপডেট ${res.updated}, নতুন ক্যাটাগরি ${res.categoriesCreated}`);
for (const e of [...errors, ...res.errors]) console.log(`  সারি ${e.row}: ${e.message}`);
await db.$disconnect();
