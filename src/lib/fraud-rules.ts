import "server-only";
import { db } from "./db";
import { fraudCheck, type FraudResult } from "./couriers";
import type { Settings } from "./settings";

export type FraudVerdict = { ratio: number | null; parcels: number; note: string; action: "ok" | "hold" | "block" };

/**
 * কুরিয়ারগুলোর রেকর্ড + এই সাইটের আগের অর্ডার মিলিয়ে কাস্টমারের ডেলিভারি রেশিও (%) বের করে।
 * রেকর্ড minParcels-এর কম হলে নতুন কাস্টমার — কোনো ব্যবস্থা নেওয়া হয় না।
 */
export function combineRatio(courier: FraudResult[], own: { delivered: number; returned: number } | null) {
  let delivered = 0, total = 0;
  const parts: string[] = [];
  for (const r of courier) {
    if (r.error) continue;
    // Steadfast মোট সংখ্যা দেয় না — রেশিও আর ডেলিভারড সংখ্যা থেকে মোট বের করা
    const d = r.delivered ?? null;
    const t = r.total ?? (d != null && r.deliveryRatio ? Math.round((d * 100) / r.deliveryRatio) : null);
    if (d == null || t == null || t <= 0) continue;
    delivered += d;
    total += t;
    parts.push(`${r.provider} ${d}/${t}`);
  }
  if (own && own.delivered + own.returned > 0) {
    delivered += own.delivered;
    total += own.delivered + own.returned;
    parts.push(`এই সাইট ${own.delivered}/${own.delivered + own.returned}`);
  }
  return { ratio: total ? Math.round((delivered * 100) / total) : null, parcels: total, note: parts.join(", ") };
}

export function decide(ratio: number | null, parcels: number, f: Settings["fraud"]): FraudVerdict["action"] {
  if (ratio == null || parcels < (Number(f.minParcels) || 0)) return "ok";
  if (f.autoBlock && ratio < Number(f.blockBelow)) return "block";
  if (f.autoHold && ratio < Number(f.holdBelow)) return "hold";
  return "ok";
}

/** অর্ডারের সময় ডাকা হয় — কুরিয়ার সার্ভার ধীর হলে ৬ সেকেন্ড পর শুধু নিজের হিসাব দিয়ে সিদ্ধান্ত */
export async function fraudVerdict(phone: string, f: Settings["fraud"]): Promise<FraudVerdict | null> {
  if (!f.autoHold && !f.autoBlock) return null;
  const courier = await Promise.race([
    fraudCheck(phone).catch(() => [] as FraudResult[]),
    new Promise<FraudResult[]>((res) => setTimeout(() => res([]), 6000)),
  ]);
  let own: { delivered: number; returned: number } | null = null;
  if (f.useOwnHistory) {
    const g = await db.order.groupBy({ by: ["status"], where: { phone, status: { in: ["DELIVERED", "RETURNED"] } }, _count: true });
    own = { delivered: g.find((x) => x.status === "DELIVERED")?._count ?? 0, returned: g.find((x) => x.status === "RETURNED")?._count ?? 0 };
  }
  const c = combineRatio(courier, own);
  return { ...c, action: decide(c.ratio, c.parcels, f) };
}
