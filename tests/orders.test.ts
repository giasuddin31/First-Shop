// ডাটাবেস টেস্ট — প্যাকের দাম, হাতে অর্ডার তৈরি/এডিট, স্টক, কাস্টমারের মোট হিসাব, অগ্রিম পেমেন্ট, একসাথে শেষ পিস কেনা
import "dotenv/config";
import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { quoteCart } from "../src/lib/pricing";
import { saveManualOrder, type ManualOrderInput } from "../src/lib/manual-order";
import { changeStatus } from "../src/lib/orders";
import { moveStock, UserError } from "../src/lib/stock";
import { codDue, courierCash } from "../src/lib/due";
import { packSaving, parsePacks } from "../src/lib/packs";
import { cleanTrx } from "../src/lib/advance";
import { advanceAmount } from "../src/lib/advance-amount";
import { confirmPayment, startPayment } from "../src/lib/sslcommerz";

const tag = "zz-ord-" + Date.now().toString(36);
const phone = "017" + String(Date.now()).slice(-8);
let loc: string, soap: string, shirt: { id: string; red: string; m: string; l: string };
const ids: string[] = [];

before(async () => {
  loc = (await db.deliveryZone.create({ data: { name: tag, charge: 70, locations: { create: { name: `${tag} Dhaka` } } }, include: { locations: true } })).locations[0].id;
  soap = (await db.product.create({ data: { name: "Soap", slug: `${tag}-soap`, price: 500, costPrice: 300, points: 2, stock: 10, packages: [{ name: "কম্বো", nameEn: "Combo", qty: 2, price: 900 }, { name: "ফ্যামিলি", qty: 4, price: 1700 }] } })).id;
  const s = await db.product.create({
    data: { name: "Shirt", slug: `${tag}-shirt`, price: 600, stock: 3, variantStock: true, colors: { create: { name: "Red" } }, sizes: { create: [{ name: "M", sortOrder: 0 }, { name: "L", priceDiff: 50, sortOrder: 1 }] } },
    include: { colors: true, sizes: { orderBy: { sortOrder: "asc" } } },
  });
  shirt = { id: s.id, red: s.colors[0].id, m: s.sizes[0].id, l: s.sizes[1].id };
  await db.productVariant.createMany({ data: [{ productId: s.id, colorId: shirt.red, sizeId: shirt.m, stock: 2 }, { productId: s.id, colorId: shirt.red, sizeId: shirt.l, stock: 1 }] });
});

after(async () => {
  mock.restoreAll();
  await db.order.deleteMany({ where: { phone } });
  await db.customer.deleteMany({ where: { phone } });
  await db.product.deleteMany({ where: { slug: { startsWith: tag } } });
  await db.deliveryZone.deleteMany({ where: { name: tag } });
  await db.$disconnect();
});

const input = (o: Partial<ManualOrderInput> = {}): ManualOrderInput => ({
  name: "টেস্ট কাস্টমার", phone, address: "রোড ১, ঢাকা", locationId: loc, deliveryCharge: 70, discount: 0, lines: [{ productId: soap, quantity: 2, unitPrice: 500 }], ...o,
});
const stock = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;
const variant = async (sizeId: string) => (await db.productVariant.findFirstOrThrow({ where: { productId: shirt.id, sizeId } })).stock;

test("প্যাকের সবচেয়ে লাভের হিসাব", () => {
  const packs = parsePacks([{ name: "a", qty: 2, price: 900 }, { name: "b", qty: 4, price: 1700 }, { name: "ভুল", qty: 0, price: 5 }, "x"]);
  assert.equal(packs.length, 2);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 8].map((q) => packSaving(500, packs, q)), [0, 100, 100, 300, 300, 400, 600]);
  assert.equal(packSaving(500, [{ name: "দামি", qty: 2, price: 1200 }], 2), 0);
});

test("কার্টে প্যাকের দাম সার্ভারে বসে, ডেলিভারিসহ মোট ঠিক", async () => {
  const q = await quoteCart([{ productId: soap, quantity: 2 }], loc, null);
  assert.equal(q.subtotal, 900);
  assert.equal(q.total, 970);
  assert.equal(q.lines[0].offerNote, "প্যাক অফার");
  assert.equal((await quoteCart([{ productId: soap, quantity: 1 }], loc, null)).subtotal, 500);
});

test("COD: অগ্রিম বাদ, আদায় হয়ে গেলে শূন্য", () => {
  const o = { total: 1000, advancePaid: 70, codCollected: false };
  assert.equal(codDue(o), 930);
  assert.equal(codDue({ ...o, codCollected: true }), 0);
  assert.equal(courierCash({ ...o, codCollected: true, status: "DELIVERED" }), 930);
  assert.equal(courierCash({ total: 1000, advancePaid: 1000, codCollected: true, status: "DELIVERED" }), 0);
});

test("অগ্রিমের টাকা ও TrxID যাচাই", () => {
  assert.equal(advanceAmount(0, { deliveryCharge: 120, total: 1000 }), 120);
  assert.equal(advanceAmount(200, { deliveryCharge: 120, total: 150 }), 150);
  assert.equal(cleanTrx(" blk7a9x2qt "), "BLK7A9X2QT");
  assert.equal(cleanTrx("123"), null);
  assert.equal(cleanTrx("ABCD-EFGH1"), null);
});

test("হাতে অর্ডার: তৈরি, এডিট, ক্যান্সেল — স্টক ও কাস্টমারের হিসাব মেলে", async () => {
  const id = await saveManualOrder(input({ source: "facebook" }), "tester");
  ids.push(id);
  let o = await db.order.findUniqueOrThrow({ where: { id }, include: { items: true, customer: true } });
  assert.equal(o.total, 1070);
  assert.equal(o.status, "CONFIRMED");
  assert.equal(o.source, "manual:facebook");
  assert.equal(o.points, 4);
  assert.equal(o.items[0].costPrice, 300);
  assert.equal(await stock(soap), 8);
  assert.deepEqual([o.customer!.ordersCount, o.customer!.totalSpent], [1, 1070]);

  // সাবান ২ → ১, সাথে শার্ট L ১টা
  await saveManualOrder(input({ id, locationId: null, discount: 20, lines: [
    { itemId: o.items[0].id, productId: soap, quantity: 1, unitPrice: 500 },
    { productId: shirt.id, colorId: shirt.red, sizeId: shirt.l, quantity: 1, unitPrice: 650 },
  ] }), "tester");
  o = await db.order.findUniqueOrThrow({ where: { id }, include: { items: true, customer: true } });
  assert.equal(o.total, 1200);
  assert.equal(o.district, `${tag} Dhaka`);
  assert.equal(await stock(soap), 9);
  assert.equal(await variant(shirt.l), 0);
  assert.equal(await stock(shirt.id), 2);
  assert.equal(o.customer!.totalSpent, 1200);

  await changeStatus(id, "CANCELLED", "tester");
  assert.equal(await stock(soap), 10);
  assert.equal(await variant(shirt.l), 1);
  const c = await db.customer.findUniqueOrThrow({ where: { phone } });
  assert.deepEqual([c.ordersCount, c.totalSpent], [0, 0]);
  await assert.rejects(saveManualOrder(input({ id }), "tester"), UserError);
});

test("হাতে অর্ডারে স্টকের বেশি নেওয়া যায় না, আর ব্যর্থ হলে কিছুই বদলায় না", async () => {
  const before = await db.order.count({ where: { phone } });
  await assert.rejects(saveManualOrder(input({ lines: [{ productId: shirt.id, colorId: shirt.red, sizeId: shirt.l, quantity: 2, unitPrice: 650 }] }), "tester"), /স্টকে নেই/);
  await assert.rejects(saveManualOrder(input({ lines: [{ productId: shirt.id, quantity: 1, unitPrice: 600 }] }), "tester"), /কালার/);
  assert.equal(await db.order.count({ where: { phone } }), before);
  assert.equal(await variant(shirt.l), 1);
});

test("একসাথে অনেকে শেষ পিস কিনলে একজনই পায়", async () => {
  const p = await db.product.create({ data: { name: "Last", slug: `${tag}-last`, price: 10, stock: 1 } });
  const r = await Promise.allSettled(Array.from({ length: 5 }, () => db.$transaction((tx) => moveStock(tx, p.id, -1, "ORDER", { guard: "Last" }))));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await stock(p.id), 0);
});

test("অনলাইনে অগ্রিম: শুধু অগ্রিমটুকু চার্জ হয়, বাকিটা COD, একই পেমেন্ট দুবার গোনা হয় না", async () => {
  process.env.SSLCOMMERZ_STORE_ID = "test";
  process.env.SSLCOMMERZ_STORE_PASSWORD = "test";
  process.env.SITE_URL ||= "http://localhost:3000";
  const id = await saveManualOrder(input(), "tester");
  await db.order.update({ where: { id }, data: { advanceDue: 70, advanceMethod: "অনলাইন" } });
  let charged = "", tran = "";
  mock.method(globalThis, "fetch", async (url: string, init?: { body?: URLSearchParams }) => {
    if (String(url).includes("gwprocess")) {
      charged = init!.body!.get("total_amount")!;
      tran = init!.body!.get("tran_id")!;
      return Response.json({ status: "SUCCESS", GatewayPageURL: "https://sandbox.sslcommerz.com/pay" });
    }
    return Response.json({ status: "VALID", tran_id: tran, amount: "70.00", currency: "BDT", bank_tran_id: "BANK1", card_type: "BKASH" });
  });
  assert.equal((await startPayment(id)).ok, true);
  assert.equal(charged, "70.00");
  for (let i = 0; i < 2; i++) assert.equal((await confirmPayment(tran, "val")).paid, true);
  const o = await db.order.findUniqueOrThrow({ where: { id } });
  assert.deepEqual([o.advancePaid, o.paymentMethod, o.paymentStatus, o.codCollected, codDue(o)], [70, "COD", "UNPAID", false, 1000]);
  assert.equal((await startPayment(id)).ok, false);
});
