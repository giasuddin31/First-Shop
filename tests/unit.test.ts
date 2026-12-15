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
