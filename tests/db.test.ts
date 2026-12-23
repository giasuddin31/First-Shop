// ডাটাবেস টেস্ট — দাম, ডেলিভারি চার্জ, আপসেল অফার, কুপন, কুরিয়ার স্ট্যাটাস।
// লোকাল ডাটাবেস লাগে (DATABASE_URL)। নিজের টেস্ট-ডাটা বানিয়ে শেষে মুছে দেয়।
import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { quoteCart } from "../src/lib/pricing";
import { mapCourierStatus } from "../src/lib/couriers";

const tag = "zz-test-" + Date.now().toString(36);
let shirt: { id: string; colorId: string; sizeId: string };
let wallet: string;
let soldOut: string;
let dhaka: string, gazipur: string, outside: string;

before(async () => {
  const zone = async (name: string, charge: number, loc: string) =>
    (await db.deliveryZone.create({ data: { name: `${tag} ${name}`, charge, locations: { create: { name: `${tag} ${loc}` } } }, include: { locations: true } })).locations[0].id;
  dhaka = await zone("dhaka", 70, "Dhaka");
  gazipur = await zone("sub", 100, "Gazipur");
  outside = await zone("out", 120, "Rajshahi");
  const w = await db.product.create({ data: { name: "Wallet", slug: `${tag}-w`, price: 450, stock: 10 } });
  wallet = w.id;
  const s = await db.product.create({
    data: {
      name: "Shirt", slug: `${tag}-s`, price: 650, stock: 5,
      colors: { create: { name: "Navy", hex: "#001f3f" } },
      sizes: { create: { name: "XL", priceDiff: 50 } },
      upsells: { create: { upsellId: wallet, offerType: "PERCENT", offerValue: 20 } },
    },
    include: { colors: true, sizes: true },
  });
  shirt = { id: s.id, colorId: s.colors[0].id, sizeId: s.sizes[0].id };
  soldOut = (await db.product.create({ data: { name: "Cap", slug: `${tag}-c`, price: 300, stock: 0 } })).id;
  await db.coupon.create({ data: { code: tag.toUpperCase(), type: "FIXED", value: 100, minOrder: 1000 } });
});

after(async () => {
  await db.coupon.deleteMany({ where: { code: tag.toUpperCase() } });
  await db.product.deleteMany({ where: { slug: { startsWith: tag } } });
  await db.deliveryZone.deleteMany({ where: { name: { startsWith: tag } } });
  await db.$disconnect();
});

const line = (o: Partial<{ productId: string; colorId: string; sizeId: string; quantity: number; upsellOf: string }>) => ({
  productId: shirt.id, colorId: shirt.colorId, sizeId: shirt.sizeId, quantity: 1, ...o,
});

test("জেলা অনুযায়ী ডেলিভারি চার্জ (৭০ / ১০০ / ১২০)", async () => {
  for (const [loc, fee] of [[dhaka, 70], [gazipur, 100], [outside, 120]] as const) {
    const q = await quoteCart([line({})], loc, null);
    assert.deepEqual(q.errors, []);
    assert.equal(q.subtotal, 700); // 650 + XL 50
    assert.equal(q.deliveryCharge, fee);
    assert.equal(q.total, 700 + fee);
  }
});

test("আপসেল ২০% ছাড় শুধু মূল প্রোডাক্টের সাথে", async () => {
  const q = await quoteCart([line({}), { productId: wallet, quantity: 1, upsellOf: shirt.id }], gazipur, null);
  assert.equal(q.subtotal, 700 + 360);
  assert.equal(q.total, 1160);
  const alone = await quoteCart([{ productId: wallet, quantity: 1, upsellOf: shirt.id }], gazipur, null);
  assert.equal(alone.subtotal, 450);
});

test("কালার/সাইজ না দিলে ও স্টক না থাকলে এরর", async () => {
  const q = await quoteCart([{ productId: shirt.id, quantity: 1 }], dhaka, null);
  assert.equal(q.errors.length, 2);
  const s = await quoteCart([{ productId: soldOut, quantity: 1 }], dhaka, null);
  assert.match(s.errors.join(), /স্টকে নেই/);
  const many = await quoteCart([line({ quantity: 6 })], dhaka, null);
  assert.match(many.errors.join(), /মাত্র ৫টি/);
  // কাস্টমার ইংরেজিতে থাকলে বার্তাও ইংরেজিতে
  const manyEn = await quoteCart([line({ quantity: 6 })], dhaka, null, "en");
  assert.match(manyEn.errors.join(), /Only 5 of/);
  const badEn = await quoteCart([line({})], dhaka, "NOPE", "en");
  assert.equal(badEn.couponError, "Invalid coupon code");
});

test("কুপন: সর্বনিম্ন অর্ডার ও ছাড়", async () => {
  const low = await quoteCart([line({})], dhaka, tag);
  assert.ok(low.couponError);
  const ok = await quoteCart([line({ quantity: 2 })], dhaka, tag);
  assert.equal(ok.couponError, null);
  assert.equal(ok.total, 1400 - 100 + 70);
  const bad = await quoteCart([line({})], dhaka, "NOPE");
  assert.match(bad.couponError || "", /সঠিক নয়/);
});

test("কুরিয়ার স্ট্যাটাস ম্যাপিং", () => {
  assert.equal(mapCourierStatus("delivered"), "DELIVERED");
  assert.equal(mapCourierStatus("Partial Delivered"), "DELIVERED");
  assert.equal(mapCourierStatus("cancelled"), "RETURNED");
  assert.equal(mapCourierStatus("Returned"), "RETURNED");
  assert.equal(mapCourierStatus("agent-returning"), "RETURNED");
  assert.equal(mapCourierStatus("delivery-completed"), "DELIVERED");
  assert.equal(mapCourierStatus("In Transit"), null);
  assert.equal(mapCourierStatus("in_review"), null);
});

test("পয়েন্ট: ডেলিভারিতে যোগ, রিটার্নে বিয়োগ, ৫০০ হলে গিফট", async () => {
  const { changeStatus } = await import("../src/lib/orders");
  const phone = "019" + String(Date.now()).slice(-8);
  const c = await db.customer.create({ data: { phone, name: "পয়েন্ট টেস্ট" } });
  const mk = (n: number) =>
    db.order.create({ data: { publicToken: `${tag}-${n}-${Math.random()}`, customerName: "x", phone, address: "x", district: "x", zone: "x", subtotal: 1, deliveryCharge: 0, total: 1, customerId: c.id, points: 300 } });
  try {
    const a = await mk(1), b = await mk(2);
    await changeStatus(a.id, "DELIVERED", "test");
    let now = await db.customer.findUniqueOrThrow({ where: { id: c.id } });
    assert.equal(now.points, 300);
    await changeStatus(a.id, "DELIVERED", "test"); // দুবার যোগ হবে না
    await changeStatus(b.id, "DELIVERED", "test"); // 600 → গিফট, 100 বাকি
    now = await db.customer.findUniqueOrThrow({ where: { id: c.id } });
    assert.equal(now.points, 100);
    assert.equal(now.pointsEarned, 600);
    assert.equal(await db.customerReward.count({ where: { customerId: c.id } }), 1);
    await changeStatus(b.id, "RETURNED", "test");
    now = await db.customer.findUniqueOrThrow({ where: { id: c.id } });
    assert.equal(now.points, -200);
    assert.equal(now.pointsEarned, 300);
  } finally {
    await db.order.deleteMany({ where: { customerId: c.id } });
    await db.customer.delete({ where: { id: c.id } });
  }
});

test("কার্টে প্রোডাক্টের পয়েন্ট হিসাব", async () => {
  await db.product.update({ where: { id: wallet }, data: { points: 7 } });
  const q = await quoteCart([{ productId: wallet, quantity: 3 }], dhaka, null);
  assert.equal(q.points, 21);
});

test("স্টক: ক্যান্সেলে ফেরত, আবার চালুতে কমে, সব হিসাব খাতায়", async () => {
  const { changeStatus } = await import("../src/lib/orders");
  const { moveStock } = await import("../src/lib/stock");
  const p = await db.product.create({ data: { name: "Stock test", slug: `${tag}-stock`, price: 100, stock: 0 } });
  const o = await db.order.create({
    data: { publicToken: `${tag}-st-${Math.random()}`, customerName: "x", phone: "01900000000", address: "x", district: "x", zone: "x", subtotal: 1, deliveryCharge: 0, total: 1, items: { create: { productId: p.id, name: "Stock test", unitPrice: 100, quantity: 3, lineTotal: 300 } } },
  });
  try {
    await db.$transaction((tx) => moveStock(tx, p.id, 10, "RESTOCK", { note: "মাল এসেছে" }));
    await db.$transaction((tx) => moveStock(tx, p.id, -3, "ORDER", { orderId: o.id }));
    await changeStatus(o.id, "CANCELLED", "test");
    assert.equal((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stock, 10);
    await changeStatus(o.id, "PENDING", "test");
    assert.equal((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stock, 7);
    const logs = await db.stockLog.findMany({ where: { productId: p.id }, orderBy: { createdAt: "asc" } });
    assert.deepEqual(logs.map((l) => [l.type, l.delta, l.after]), [["RESTOCK", 10, 10], ["ORDER", -3, 7], ["CANCEL", 3, 10], ["ORDER", -3, 7]]);
  } finally {
    await db.order.delete({ where: { id: o.id } });
    await db.product.delete({ where: { id: p.id } });
  }
});

test("কালার × সাইজ অনুযায়ী স্টক: শেষ হওয়া জোড়ায় এরর, ক্যান্সেলে সেই জোড়ায় ফেরত", async () => {
  const { changeStatus } = await import("../src/lib/orders");
  const { moveStock, moveVariantStock } = await import("../src/lib/stock");
  const p = await db.product.create({
    data: {
      name: "Variant tee", slug: `${tag}-vt`, price: 500, stock: 0, variantStock: true,
      colors: { create: [{ name: "Red", sortOrder: 0 }, { name: "Blue", sortOrder: 1 }] },
      sizes: { create: [{ name: "M", sortOrder: 0 }, { name: "L", sortOrder: 1 }] },
    },
    include: { colors: { orderBy: { sortOrder: "asc" } }, sizes: { orderBy: { sortOrder: "asc" } } },
  });
  const [red, blue] = p.colors.map((c) => c.id);
  const [m, l] = p.sizes.map((x) => x.id);
  await db.$transaction(async (tx) => {
    await moveVariantStock(tx, p.id, red, m, 2);
    await moveVariantStock(tx, p.id, blue, l, 5);
    await moveStock(tx, p.id, 7, "RESTOCK");
  });
  const o = await db.order.create({
    data: {
      publicToken: `${tag}-vt-${Math.random()}`, customerName: "x", phone: "01900000001", address: "x", district: "x", zone: "x", subtotal: 1, deliveryCharge: 0, total: 1,
      items: { create: { productId: p.id, name: "Variant tee", color: "Red", size: "M", colorId: red, sizeId: m, unitPrice: 500, quantity: 2, lineTotal: 1000 } },
    },
  });
  try {
    // মোট স্টক ৭ হলেও Red/L একটাও নেই
    const none = await quoteCart([{ productId: p.id, colorId: red, sizeId: l, quantity: 1 }], dhaka, null);
    assert.equal(none.errors.length, 1);
    assert.match(none.errors[0], /Red — L/);
    const tooMany = await quoteCart([{ productId: p.id, colorId: red, sizeId: m, quantity: 3 }], dhaka, null);
    assert.match(tooMany.errors[0], /মাত্র ২টি|মাত্র 2টি/);
    const ok = await quoteCart([{ productId: p.id, colorId: red, sizeId: m, quantity: 2 }, { productId: p.id, colorId: blue, sizeId: l, quantity: 3 }], dhaka, null);
    assert.deepEqual(ok.errors, []);
    assert.equal(ok.lines[0].colorId, red);
    assert.equal(ok.lines[0].sizeId, m);

    // অর্ডার চালু অবস্থা থেকে ক্যান্সেল → Red/M এ ২টা ফেরত
    await changeStatus(o.id, "CANCELLED", "test");
    const v = async (c: string, s: string) => (await db.productVariant.findUnique({ where: { productId_colorId_sizeId: { productId: p.id, colorId: c, sizeId: s } } }))?.stock;
    assert.equal(await v(red, m), 4);
    assert.equal(await v(blue, l), 5);
    assert.equal((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stock, 9);
    await changeStatus(o.id, "PENDING", "test");
    assert.equal(await v(red, m), 2);
    assert.equal((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stock, 7);
  } finally {
    await db.order.delete({ where: { id: o.id } });
    await db.product.delete({ where: { id: p.id } });
  }
});

test("ডিফল্ট ক্যাটাগরি দুবার চালালেও ডুপ্লিকেট হয় না", async () => {
  const { addDefaultCategories, DEFAULT_CATEGORIES } = await import("../src/lib/default-categories");
  const before = new Set((await db.category.findMany({ select: { id: true } })).map((c) => c.id));
  try {
    await addDefaultCategories(db);
    const n1 = await db.category.count();
    assert.equal(await addDefaultCategories(db), 0);
    assert.equal(await db.category.count(), n1);
    for (const c of DEFAULT_CATEGORIES) assert.ok(await db.category.findFirst({ where: { OR: [{ slug: c.slug }, { name: c.name }] } }), c.slug);
  } finally {
    // টেস্টে নতুন যোগ হওয়াগুলো মুছে আগের অবস্থায় ফেরা
    const added = (await db.category.findMany({ select: { id: true, parentId: true } })).filter((c) => !before.has(c.id));
    await db.category.deleteMany({ where: { id: { in: added.filter((c) => c.parentId).map((c) => c.id) } } });
    await db.category.deleteMany({ where: { id: { in: added.map((c) => c.id) } } });
  }
});

test("বিক্রির রিপোর্ট: MRP, অফার ও কুপন ছাড় আলাদা, মোট মেলে", async () => {
  const { salesReport } = await import("../src/lib/sales-report");
  const name = `${tag} রিপোর্ট`;
  const o = await db.order.create({
    data: {
      publicToken: `${tag}-sr-${Math.random()}`, customerName: "x", phone: "01900000001", address: "x", district: "x", zone: "x",
      subtotal: 900, discount: 90, deliveryCharge: 70, total: 880,
      items: { create: [
        { name, unitPrice: 300, quantity: 2, discount: 0, lineTotal: 600, mrp: 400, costPrice: 200 },
        { name: `${name} ২`, unitPrice: 400, quantity: 1, discount: 100, lineTotal: 300 },
      ] },
    },
  });
  try {
    const r = await salesReport({ q: tag });
    const a = r.rows.find((x) => x.name === name)!, b = r.rows.find((x) => x.name === `${name} ২`)!;
    assert.equal(a.mrpDiscount, 200);
    assert.equal(a.couponDiscount + b.couponDiscount, 90); // কুপন ভাগ হয়ে যোগফল ঠিক
    assert.equal(a.couponDiscount, 60);
    assert.equal(a.net, 540);
    assert.equal(a.profit, 140);
    assert.equal(b.offerDiscount, 100);
    assert.equal(b.profit, null);
    assert.equal(r.totals.net, 810);
    assert.equal(r.totals.discount, 200 + 100 + 90);
  } finally {
    await db.order.delete({ where: { id: o.id } });
  }
});

test("Excel ইমপোর্ট: বাংলা কলাম/সংখ্যা পড়ে, দ্বিতীয়বার ডুপ্লিকেট করে না", async () => {
  const { parseRows, importProducts } = await import("../src/lib/product-import");
  const { parseCsv } = await import("../src/lib/csv");
  const root = `${tag} ইমপোর্ট`;
  const csv = `নাম,নাম (English),দাম,MRP,ইউনিট,মূল ক্যাটাগরি,সাব-ক্যাটাগরি,স্টক,কালার,চালু\n"${tag} চাল, মিনিকেট",Miniket Rice,"৳ ৪২০","৪৬০",৫ কেজি,${root},চাল,১২,,হ্যাঁ\n${tag} শার্ট,,650,500,,${root},,,"লাল, কালো",না\n,,100\n${tag} ভুল,,abc`;
  const { items, errors } = parseRows(parseCsv(csv));
  assert.equal(items.length, 2);
  assert.equal(errors.length, 2); // নাম নেই + দাম ভুল
  assert.equal(items[0].price, 420);
  assert.equal(items[0].mrp, 460);
  assert.equal(items[1].mrp, null); // MRP দামের চেয়ে কম হলে বাদ
  assert.equal(items[1].active, false);
  try {
    const r1 = await importProducts(db, items, "test");
    assert.deepEqual([r1.created, r1.updated, r1.categoriesCreated, r1.errors.length], [2, 0, 2, 0]);
    const r2 = await importProducts(db, items, "test");
    assert.deepEqual([r2.created, r2.updated, r2.categoriesCreated], [0, 2, 0]);
    const rice = await db.product.findFirstOrThrow({ where: { name: `${tag} চাল, মিনিকেট` }, include: { category: { include: { parent: true } } } });
    assert.equal(rice.stock, 12);
    assert.equal(rice.nameEn, "Miniket Rice");
    assert.equal(rice.trackStock, true);
    assert.equal(rice.category?.name, "চাল");
    assert.equal(rice.category?.parent?.name, root);
    const shirt = await db.product.findFirstOrThrow({ where: { name: `${tag} শার্ট` }, include: { colors: true } });
    assert.equal(shirt.trackStock, false);
    assert.deepEqual(shirt.colors.map((c) => c.name).sort(), ["কালো", "লাল"]);
  } finally {
    await db.product.deleteMany({ where: { name: { startsWith: tag } } });
    // MySQL একই টেবিলের সাব-কোয়েরি দিয়ে ডিলিট করতে দেয় না — আগে id বের করে নিই
    const kids = await db.category.findMany({ where: { parent: { name: root } }, select: { id: true } });
    await db.category.deleteMany({ where: { id: { in: kids.map((k) => k.id) } } });
    await db.category.deleteMany({ where: { name: root } });
  }
});

test("Excel ইমপোর্ট: ছবির লিংক নামায়, কালারে ছবি বসায়, আবার চালালে ডুপ্লিকেট নয়", async () => {
  const { parseRows, importProducts } = await import("../src/lib/product-import");
  const { parseCsv } = await import("../src/lib/csv");
  const root = `${tag} ছবি`;
  const csv = `নাম,দাম,মূল ক্যাটাগরি,কালার,ছবির লিংক\n${tag} টুপি,300,${root},"লাল, কালো",https://a.example/1.jpg | https://a.example/2.jpg\n${tag} মোজা,100,${root},,https://a.example/bad.jpg\n${tag} ব্যাগ,500,${root},,/uploads/x/own.webp https://a.example/1.jpg`;
  const { items } = parseRows(parseCsv(csv));
  const calls: string[] = [];
  const saveImage = async (u: string) => { calls.push(u); if (u.includes("bad")) throw new Error("ডাউনলোড হয়নি (404)"); return `/uploads/t/${u.split("/").pop()}.webp`; };
  try {
    const r1 = await importProducts(db, items, "test", { saveImage });
    assert.equal(r1.imageProducts, 2);
    assert.equal(r1.imagesSaved, 4);
    assert.equal(r1.imageErrors.length, 1);
    assert.equal(r1.imageErrors[0].name, `${tag} মোজা`);
    assert.deepEqual(calls.sort(), ["https://a.example/1.jpg", "https://a.example/2.jpg", "https://a.example/bad.jpg"]); // একই লিংক একবারই নামানো
    const hat = await db.product.findFirstOrThrow({ where: { name: `${tag} টুপি` }, include: { images: { orderBy: { sortOrder: "asc" } }, colors: { orderBy: { sortOrder: "asc" } } } });
    assert.deepEqual(hat.images.map((i) => i.url), ["/uploads/t/1.jpg.webp", "/uploads/t/2.jpg.webp"]);
    assert.deepEqual(hat.colors.map((c) => c.image), ["/uploads/t/1.jpg.webp", "/uploads/t/2.jpg.webp"]);
    const bag = await db.product.findFirstOrThrow({ where: { name: `${tag} ব্যাগ` }, include: { images: { orderBy: { sortOrder: "asc" } } } });
    assert.deepEqual(bag.images.map((i) => i.url), ["/uploads/x/own.webp", "/uploads/t/1.jpg.webp"]);
    const r2 = await importProducts(db, items, "test", { saveImage });
    assert.deepEqual([r2.imagesSaved, r2.imageErrors.length], [0, 1]); // শুধু আগে ফেল করা মোজার ছবি আবার চেষ্টা হয় (আবার ফেল)
    assert.equal(await db.productImage.count({ where: { product: { name: { startsWith: tag } } } }), 4);
  } finally {
    await db.product.deleteMany({ where: { name: { startsWith: tag } } });
    await db.category.deleteMany({ where: { name: root } });
  }
});

test("সাজেস্টেড প্রোডাক্ট: অ্যাডমিনের বাছাই আগে, তারপর একই ক্যাটাগরি, দেখা প্রোডাক্ট বাদ", async () => {
  const { suggestFor } = await import("../src/lib/catalog");
  const cat = await db.category.create({ data: { name: `${tag} সাজেস্ট`, slug: `${tag}-sg` } });
  try {
    const mk = (n: string, extra = {}) => db.product.create({ data: { name: `${tag} ${n}`, slug: `${tag}-${n}`.toLowerCase(), price: 100, trackStock: false, categoryId: cat.id, ...extra } });
    const main = await mk("main");
    const same1 = await mk("same1", { sortOrder: 1 });
    const off = await mk("off", { active: false });
    const pick = await db.product.create({ data: { name: `${tag} pick`, slug: `${tag}-pick`.toLowerCase(), price: 50, trackStock: false } });
    await db.productSuggestion.create({ data: { productId: main.id, suggestedId: pick.id } });
    const list = await suggestFor([main.id], 10);
    assert.equal(list[0].id, pick.id); // অ্যাডমিনের বাছাই প্রথমে
    assert.ok(list.some((x) => x.id === same1.id));
    assert.ok(!list.some((x) => x.id === main.id || x.id === off.id));
    const inCart = await suggestFor([main.id, pick.id], 10);
    assert.ok(!inCart.some((x) => x.id === pick.id));
  } finally {
    await db.product.deleteMany({ where: { name: { startsWith: tag } } });
    await db.category.delete({ where: { id: cat.id } });
  }
});
