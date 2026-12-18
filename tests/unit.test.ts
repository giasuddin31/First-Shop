// ইউনিট টেস্ট — ডাটাবেস লাগে না।  চালান: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone, slugify, taka } from "../src/lib/format";
import { splitLandingHtml } from "../src/lib/landing-html";
import { toCsv } from "../src/lib/csv";
import { rateLimit } from "../src/lib/rate-limit";

test("মোবাইল নম্বর ঠিক ফরম্যাটে আসে", () => {
  assert.equal(normalizePhone("01712345678"), "01712345678");
  assert.equal(normalizePhone("+880 1712-345678"), "01712345678");
  assert.equal(normalizePhone("8801712345678"), "01712345678");
  assert.equal(normalizePhone("০১৭১২৩৪৫৬৭৮"), "01712345678");
  assert.equal(normalizePhone("01212345678"), null);
  assert.equal(normalizePhone("0171234567"), null);
  assert.equal(normalizePhone(""), null);
});

test("slug ও টাকা", () => {
  assert.equal(slugify("  Premium Cotton T-Shirt! "), "premium-cotton-t-shirt");
  assert.equal(taka(1160), "৳1,160");
});

test("ল্যান্ডিং HTML থেকে স্টাইল/স্ক্রিপ্ট আলাদা হয়", () => {
  const r = splitLandingHtml(
    `<!doctype html><html><head><title>অফার</title><style>.a{color:red}</style><script>x()</script></head><body><h1>Hi</h1><script>y()</script></body></html>`,
  );
  assert.equal(r.title, "অফার");
  assert.match(r.styles, /\.a\{color:red\}/);
  assert.match(r.scripts, /x\(\)/);
  assert.match(r.scripts, /y\(\)/);
  assert.equal(r.body.trim(), "<h1>Hi</h1>");
});

test("CSV-তে Excel ফর্মুলা ইনজেকশন আটকায়", () => {
  const csv = toCsv([["=HYPERLINK(1)", 'a"b', "x,y"]]);
  assert.equal(csv, "﻿'=HYPERLINK(1),\"a\"\"b\",\"x,y\"");
});

test("রেট লিমিট সীমার পরে আটকায়", () => {
  const key = "t:" + Math.random();
  for (let i = 0; i < 3; i++) assert.equal(rateLimit(key, 3, 60_000), true);
  assert.equal(rateLimit(key, 3, 60_000), false);
});

test("প্রোফাইল ছবি: ৪০০×৪০০ WebP হয়, ছবি না হলে বা বড় হলে এরর", async () => {
  const sharp = (await import("sharp")).default;
  const { processAvatar, AVATAR_MAX_BYTES } = await import("../src/lib/uploads");
  const png = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#194D34" } }).png().toBuffer();
  const out = await processAvatar(png, "image/png");
  const meta = await sharp(out).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ["webp", 400, 400]);
  await assert.rejects(processAvatar(Buffer.from("<svg></svg>"), "image/svg+xml"), /JPG, PNG বা WebP/);
  await assert.rejects(processAvatar(Buffer.from("not an image"), "image/jpeg"), /খোলা যাচ্ছে না/);
  await assert.rejects(processAvatar(Buffer.alloc(AVATAR_MAX_BYTES + 1), "image/jpeg"), /৩MB/);
});

test("ছবির লিংক ভাগ করা ও প্রাইভেট ঠিকানা আটকানো", async () => {
  const { splitImageUrls } = await import("../src/lib/product-import");
  const { isPrivateAddress } = await import("../src/lib/uploads");
  assert.deepEqual(splitImageUrls("https://a.com/1.jpg | https://a.com/2.jpg\nhttps://a.com/3.jpg https://a.com/1.jpg"), ["https://a.com/1.jpg", "https://a.com/2.jpg", "https://a.com/3.jpg"]);
  assert.deepEqual(splitImageUrls("ftp://x/y.jpg | javascript:alert(1)"), []);
  for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.5", "172.20.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"]) assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ["8.8.8.8", "104.21.3.4", "2606:4700::1"]) assert.equal(isPrivateAddress(ip), false, ip);
});

test("দুই ভাষা: অনুবাদ, সংখ্যা, ইউনিট আর জায়গার নাম", async () => {
  const { makeT, translate, autoUnitEn, placeName, pick } = await import("../src/lib/i18n");
  const bn = makeT("bn");
  const en = makeT("en");
  assert.equal(bn("কার্ট"), "কার্ট");
  assert.equal(en("কার্ট"), "Cart");
  assert.equal(bn("মাত্র {n}টি বাকি আছে!", { n: 3 }), "মাত্র ৩টি বাকি আছে!");
  assert.equal(en("মাত্র {n}টি বাকি আছে!", { n: 3 }), "Only 3 left!");
  assert.equal(en("অজানা লেখা"), "অজানা লেখা"); // অনুবাদ না থাকলে বাংলাটাই
  assert.equal(translate("en", "অর্ডার #42 ডেলিভারি"), "Order #42 delivered"); // সংখ্যাসহ সার্ভারের বার্তা
  assert.equal(bn.n(125), "১২৫");
  assert.equal(en.n(125), "125");
  assert.equal(autoUnitEn("৫ লিটার"), "5 L");
  assert.equal(autoUnitEn("৫০০ গ্রাম"), "500 g");
  assert.equal(autoUnitEn("১টি"), "1 pc");
  assert.equal(autoUnitEn("১ পিস"), "1 pc");
  assert.equal(autoUnitEn("৪০ পিস"), "40 pcs");
  assert.equal(placeName("en", "সাভার (Savar)"), "Savar");
  assert.equal(placeName("bn", "সাভার (Savar)"), "সাভার (Savar)");
  assert.equal(pick("en", "চাল", null), "Rice");
  assert.equal(pick("en", "চাল", "Premium Rice"), "Premium Rice");
  // "ড়" দুইভাবে লেখা থাকলেও মেলে
  assert.equal(pick("en", "ঢাকার বাইরে".normalize("NFD")), "Outside Dhaka");
});

test("localize: ইংরেজি ঘর থাকলে সেটা, না থাকলে অভিধান, শেষে বাংলা", async () => {
  const { localize } = await import("../src/lib/i18n");
  const p = {
    name: "মিনিকেট চাল", nameEn: "Miniket Rice", unit: "৫ কেজি", unitEn: null, shortDescription: "ভালো চাল", shortDescriptionEn: "",
    category: { name: "চাল", nameEn: null }, colors: [{ name: "কালো", nameEn: null }, { name: "অদ্ভুত রং", nameEn: null }],
    createdAt: new Date(0),
  };
  const e = localize("en", p);
  assert.equal(e.name, "Miniket Rice");
  assert.equal(e.unit, "5 kg");
  assert.equal(e.shortDescription, "ভালো চাল");
  assert.equal(e.category.name, "Rice");
  assert.deepEqual(e.colors.map((c) => c.name), ["Black", "অদ্ভুত রং"]);
  assert.ok(e.createdAt instanceof Date);
  assert.equal(localize("bn", p), p);
  const s = localize("en", { trustItems: [{ title: "ক" }], trustItemsEn: [{ title: "A" }], tagline: "বাংলা", taglineEn: "English" });
  assert.equal(s.trustItems[0].title, "A");
  assert.equal(s.tagline, "English");
  assert.equal(localize("en", { trustItems: [{ title: "ক" }], trustItemsEn: [] }).trustItems[0].title, "ক");
});

test("দোকানের প্রতিটা t(\"...\") লেখার ইংরেজি অনুবাদ আছে", async () => {
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { lookupEn } = await import("../src/lib/i18n");
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? (/generated|admin/.test(f) ? [] : walk(p)) : /\.tsx?$/.test(f) ? [p] : [];
  });
  const missing: string[] = [];
  for (const file of walk("src")) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/(?:\b(?:t|tr)\(\s*|translate\(\s*\w+\s*,\s*)"((?:[^"\\]|\\.)*)"/g)) {
      const key = JSON.parse(`"${m[1]}"`) as string;
      if (/[ঀ-৿]/.test(key) && lookupEn(key) == null) missing.push(`${file}: ${key}`);
    }
  }
  assert.deepEqual(missing, [], "এই লেখাগুলোর ইংরেজি src/lib/i18n/en.ts-এ দিন");
});

test("SSLCommerz পেমেন্ট যাচাই — টাকা, tran_id, স্ট্যাটাস না মিললে পরিশোধিত হবে না", async () => {
  const { checkValidation } = await import("../src/lib/sslcommerz");
  const order = { paymentTxnId: "NS12-abcdef0123", total: 1250 };
  const ok = { status: "VALID", tran_id: "NS12-abcdef0123", amount: "1250.00", currency: "BDT" };
  assert.equal(checkValidation(ok, order), null);
  assert.equal(checkValidation({ ...ok, status: "VALIDATED" }, order), null);
  assert.notEqual(checkValidation({ ...ok, status: "INVALID_TRANSACTION" }, order), null);
  assert.notEqual(checkValidation({ ...ok, status: "FAILED" }, order), null);
  assert.notEqual(checkValidation({ ...ok, amount: "1249.99" }, order), null);
  assert.notEqual(checkValidation({ ...ok, amount: "abc" }, order), null);
  assert.notEqual(checkValidation({ ...ok, tran_id: "NS13-abcdef0123" }, order), null);
  assert.notEqual(checkValidation({ ...ok, currency: "USD" }, order), null);
  assert.notEqual(checkValidation(ok, { ...order, paymentTxnId: null }), null);
});

test("SSLCommerz ডিফল্টে টেস্ট মোড (sandbox), কী না থাকলে বন্ধ", async () => {
  const { sslczConfig } = await import("../src/lib/sslcommerz");
  const saved = { ...process.env };
  delete process.env.SSLCOMMERZ_SANDBOX;
  delete process.env.SSLCOMMERZ_STORE_ID;
  delete process.env.SSLCOMMERZ_STORE_PASSWORD;
  assert.equal(sslczConfig().sandbox, true);
  assert.equal(sslczConfig().configured, false);
  assert.match(sslczConfig().base, /sandbox\.sslcommerz\.com/);
  process.env.SSLCOMMERZ_SANDBOX = "0";
  process.env.SSLCOMMERZ_STORE_ID = "x";
  process.env.SSLCOMMERZ_STORE_PASSWORD = "y";
  assert.equal(sslczConfig().sandbox, false);
  assert.equal(sslczConfig().configured, true);
  assert.match(sslczConfig().base, /securepay\.sslcommerz\.com/);
  process.env = saved;
});
