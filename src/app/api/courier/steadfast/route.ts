import crypto from "node:crypto";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { mapCourierStatus } from "@/lib/couriers";
import { changeStatus } from "@/lib/orders";

/**
 * Steadfast webhook — পার্সেলের স্ট্যাটাস বদলালে Steadfast এখানে জানায়।
 * Steadfast প্যানেলে Callback URL দিন: https://<আপনার-ডোমেইন>/api/courier/steadfast
 * আর Bearer Token হিসেবে সেটিংসের "Webhook Token" দিন।
 */
export async function POST(req: Request) {
  const c = await getSetting("courier");
  if (!c.steadfastWebhookToken) return Response.json({ error: "Webhook token is not configured" }, { status: 500 });
  const got = Buffer.from(req.headers.get("authorization") || "");
  const want = Buffer.from(`Bearer ${c.steadfastWebhookToken}`);
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  let b: { consignment_id?: string | number; status?: string; notification_type?: string };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Bad JSON" }, { status: 400 });
  }
  if (!b.consignment_id || typeof b.status !== "string") return Response.json({ status: "ignored" });

  const o = await db.order.findFirst({ where: { consignmentId: String(b.consignment_id), courierName: "Steadfast" } });
  if (!o) return Response.json({ status: "unknown consignment" });
  await db.order.update({ where: { id: o.id }, data: { courierStatus: b.status, courierSyncedAt: new Date() } });
  const mapped = mapCourierStatus(b.status);
  if (mapped && mapped !== o.status) await changeStatus(o.id, mapped, "Steadfast webhook");
  return Response.json({ status: "success" });
}
