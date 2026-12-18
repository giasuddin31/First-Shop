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
// --if-empty: শুধু তখনই বসাবে যখন একটাও প্রোডাক্ট নেই (প্রথমবার সেটআপে)
if (process.argv.includes("--if-empty") && (await db.product.count()) > 0) {
  console.log("প্রোডাক্ট আগে থেকেই আছে — ইমপোর্ট বাদ");
  await db.$disconnect();
  process.exit(0);
}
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
const withImages = items.filter((i) => i.images.length).length;
if (withImages) console.log(`${withImages}টা প্রোডাক্টের ছবি লিংক থেকে নামানো হবে — একটু সময় লাগতে পারে...`);
const res = await importProducts(db, items, "Excel import");
console.log(`✓ নতুন ${res.created}, আপডেট ${res.updated}, নতুন ক্যাটাগরি ${res.categoriesCreated}`);
console.log(`✓ ছবি: ${res.imageProducts}টা প্রোডাক্টে মোট ${res.imagesSaved}টা ছবি${res.imageErrors.length ? `, নামানো যায়নি ${res.imageErrors.length}টা` : ""}`);
for (const e of [...errors, ...res.errors]) console.log(`  সারি ${e.row}: ${e.message}`);
for (const e of res.imageErrors) console.log(`  ছবি (সারি ${e.row}, ${e.name}): ${e.message} — ${e.url}`);

// Docker-এ এই স্ক্রিপ্ট root হিসেবে চলে; ওয়েবসাইট (ইউজার 1001) যেন পরে এই ফোল্ডারে নতুন ছবি রাখতে পারে
if (process.getuid?.() === 0 && process.env.UPLOAD_DIR) {
  const { execFileSync } = await import("node:child_process");
  try { execFileSync("chown", ["-R", "1001:1001", process.env.UPLOAD_DIR]); } catch { /* লোকাল মেশিনে দরকার নেই */ }
}
await db.$disconnect();
