// ডাটাবেস টেস্ট — কাস্টমারের অ্যাকাউন্ট মুছে ফেলা
import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { deleteCustomerData } from "../src/lib/customer-delete";
import { UserError } from "../src/lib/stock";

const phone = "018" + String(Date.now()).slice(-8);

after(async () => {
  await db.order.deleteMany({ where: { phone } });
  await db.customer.deleteMany({ where: { phone } });
  await db.abandonedCheckout.deleteMany({ where: { phone } });
  await db.$disconnect();
});

test("চলমান অর্ডার থাকলে আটকায়, শেষ হলে ব্যক্তিগত তথ্য মুছে হিসাব রাখে", async () => {
  const c = await db.customer.create({
    data: { phone, name: "রহিম", address: "রোড ১", passwordHash: "x", points: 5, pointLogs: { create: { delta: 5, reason: "টেস্ট" } }, sessions: { create: { id: phone, expiresAt: new Date(Date.now() + 1e6) } } },
  });
  const order = (status: "DELIVERED" | "SHIPPED", customerId: string | null) =>
    db.order.create({ data: { publicToken: `${phone}-${status}`, status, customerName: "রহিম", phone, address: "রোড ১", notes: "নোট", ip: "1.2.3.4", userAgent: "ua", district: "ঢাকা", zone: "ঢাকা", subtotal: 500, deliveryCharge: 70, total: 570, customerId } });
  const done = await order("DELIVERED", c.id);
  const running = await order("SHIPPED", null);
  await db.abandonedCheckout.create({ data: { visitorId: phone, phone, name: "রহিম", cart: [] } });

  await assert.rejects(deleteCustomerData(c.id), UserError);
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: done.id } })).customerName, "রহিম");

  await db.order.update({ where: { id: running.id }, data: { status: "CANCELLED" } });
  await deleteCustomerData(c.id);

  assert.equal(await db.customer.count({ where: { phone } }), 0);
  assert.equal(await db.pointLog.count({ where: { customerId: c.id } }), 0);
  assert.equal(await db.customerSession.count({ where: { customerId: c.id } }), 0);
  assert.equal(await db.abandonedCheckout.count({ where: { phone } }), 0);
  for (const o of await db.order.findMany({ where: { phone } })) {
    assert.equal(o.customerName, "মুছে ফেলা অ্যাকাউন্ট");
    assert.equal(o.address, "-");
    assert.deepEqual([o.notes, o.ip, o.userAgent, o.customerId], [null, null, null, null]);
    assert.deepEqual([o.total, o.district, o.phone], [570, "ঢাকা", phone]);
  }
  await deleteCustomerData(c.id); // আবার চাপলে সমস্যা নেই
});
