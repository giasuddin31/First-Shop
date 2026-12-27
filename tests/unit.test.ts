// ইউনিট টেস্ট — ডাটাবেস লাগে না।  চালান: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone, slugify, taka } from "../src/lib/format";
import { scopeLandingCss, splitLandingHtml } from "../src/lib/landing-html";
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

test("ল্যান্ডিং-এর CSS চেকআউট ফর্মে লাগে না", () => {
  const css = scopeLandingCss(`:root{--a:1}*{padding:0}body{overflow-x:hidden}h1,.card:is(.x,.y){color:red}body.open .menu{top:0}html body > .z{top:0}@media (min-width:9px){button{border:0}}@keyframes k{from{top:0}50%{top:1px}}`);
  assert.equal(
    css,
    `.landing-content{--a:1}.landing-content *{padding:0}.landing-content{overflow-x:clip}.landing-content h1,.landing-content .card:is(.x,.y){color:red}.landing-content.open .menu, body.open .landing-content .menu{top:0}.landing-content > .z{top:0}@media (min-width:9px){.landing-content button{border:0}}@keyframes k{from{top:0}50%{top:1px}}`,
  );
  assert.equal(scopeLandingCss("a{color:red"), "a{color:red");
  const r = splitLandingHtml(`<html><body class="dark" style='color:red'><p>x</p></body></html>`);
  assert.equal(r.bodyClass, "dark");
  assert.equal(r.bodyStyle, "color:red");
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

test("Android অ্যাপের ফিঙ্গারপ্রিন্ট পেস্ট করা লেখা থেকে ঠিকমতো পড়ে", async () => {
  const { parseFingerprints } = await import("../src/lib/android-app");
  const hex = "ab".repeat(32);
  const colon = Array(32).fill("AB").join(":");
  assert.deepEqual(parseFingerprints(`SHA-256: ${colon}\n${hex}`), [colon]);
  assert.deepEqual(parseFingerprints("SHA-1: " + Array(20).fill("AB").join(":")), []);
  assert.deepEqual(parseFingerprints(""), []);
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

test("ফ্রড রেশিও: কুরিয়ার + নিজের অর্ডার মিলিয়ে, নতুন কাস্টমারে ব্যবস্থা নেই", async () => {
  const { combineRatio, decide } = await import("../src/lib/fraud-rules");
  const c = combineRatio(
    [
      { provider: "Steadfast", delivered: 8, deliveryRatio: 80, checkedAt: "" },
      { provider: "Pathao", delivered: 1, total: 4, checkedAt: "" },
      { provider: "Bad", error: "x", checkedAt: "" },
    ],
    { delivered: 1, returned: 1 },
  );
  assert.equal(c.parcels, 10 + 4 + 2);
  assert.equal(c.ratio, Math.round((10 * 100) / 16));
  const f = { autoHold: true, holdBelow: 70, autoBlock: true, blockBelow: 30, minParcels: 3, useOwnHistory: true, duplicateMinutes: 0 };
  assert.equal(decide(63, 16, f), "hold");
  assert.equal(decide(20, 16, f), "block");
  assert.equal(decide(90, 16, f), "ok");
  assert.equal(decide(0, 2, f), "ok"); // রেকর্ড কম — নতুন কাস্টমার
  assert.equal(decide(null, 0, f), "ok");
  assert.equal(decide(20, 16, { ...f, autoBlock: false }), "hold");
});

test("লাভের হিসাব: অ্যাড খরচ ক্যাম্পেইন বাছাই ও ডলার রেট, কুরিয়ার খরচ", async () => {
  const { adSpendBdt, courierCostOf } = await import("../src/lib/profit");
  const ads = { fbAccessToken: "", fbAdAccounts: "", usdRate: 120, campaignKeyword: "shop", excludedCampaigns: ["c3"], lastSync: "", lastError: "" };
  const rows = [
    { campaignId: "c1", campaignName: "Shop offer", currency: "USD", spend: 10, source: "api" },
    { campaignId: "c2", campaignName: "Other business", currency: "USD", spend: 50, source: "api" },
    { campaignId: "c3", campaignName: "Shop retarget", currency: "USD", spend: 5, source: "api" },
    { campaignId: "m1", campaignName: "TikTok", currency: "BDT", spend: 300, source: "manual" },
  ];
  assert.equal(adSpendBdt(rows, ads), 10 * 120 + 300);
  const p = { basis: "valid", courierCost: 0, codPercent: 1, returnCost: 60, expenseCategories: "" };
  assert.equal(courierCostOf({ courierCharge: null, deliveryCharge: 70 }, p), 70);
  assert.equal(courierCostOf({ courierCharge: null, deliveryCharge: 70 }, { ...p, courierCost: 65 }), 65);
  assert.equal(courierCostOf({ courierCharge: 55, deliveryCharge: 70 }, { ...p, courierCost: 65 }), 55);
});

test("WooCommerce প্রোডাক্ট → ইমপোর্টের সারি, অ্যাড অ্যাকাউন্ট আইডি", async () => {
  const { wooToRow } = await import("../src/lib/integrations");
  const { parseAccounts } = await import("../src/lib/ads");
  const r = wooToRow({
    id: 7, name: "T-Shirt &amp; Cap", status: "publish", sku: "", price: "450", regular_price: "600", sale_price: "450",
    short_description: "<p>Soft cotton</p>", description: "", manage_stock: true, stock_quantity: 12,
    categories: [{ name: "Fashion" }], images: [{ src: "https://x.com/a.jpg" }], attributes: [{ name: "Color", options: ["Red", "Blue"] }, { name: "Size", options: ["M"] }],
  }, 2)!;
  assert.equal(r.price, 450);
  assert.equal(r.mrp, 600);
  assert.equal(r.sku, "woo-7");
  assert.equal(r.stock, 12);
  assert.deepEqual(r.colors, ["Red", "Blue"]);
  assert.equal(r.short, "Soft cotton");
  assert.equal(wooToRow({ id: 1, name: "x", price: "0", regular_price: "", sale_price: "" } as never, 3), null);
  assert.deepEqual(parseAccounts("act_123, 456 act_123 foo"), ["act_123", "act_456"]);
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

test("কালার থিম: ১০টা আলাদা থিম, আর প্রতিটায় লেখা স্পষ্ট পড়া যায় (কনট্রাস্ট ৪.৫+)", async () => {
  const { SITE_THEMES, siteTheme } = await import("../src/lib/site-themes");
  assert.equal(new Set(SITE_THEMES.map((t) => t.id)).size, 10);
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const t of SITE_THEMES)
    for (const [bg, fg] of [[t.bar, t.barText], [t.header, t.headerText], [t.nav, t.navText], [t.button, t.buttonText], [t.footer, t.footerText], [t.footer, t.footerTitle]]) {
      const [hi, lo] = [lum(bg), lum(fg)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      assert.ok(ratio >= 4.5, `${t.id}: ${fg} on ${bg} = ${ratio.toFixed(2)}`);
    }
  assert.equal(siteTheme("classic"), null);
  assert.equal(siteTheme("মুছে-ফেলা-থিম"), null);
});
