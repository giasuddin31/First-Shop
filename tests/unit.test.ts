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
