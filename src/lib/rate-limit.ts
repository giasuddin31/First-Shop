/**
 * সহজ রেট লিমিট (মেমরিতে)। একটা সার্ভারে চালানোর জন্য যথেষ্ট।
 * key-প্রতি `windowMs` সময়ে সর্বোচ্চ `limit` বার অনুমতি দেয়।
 */
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 50_000) {
    for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
  }
  const b = buckets.get(key);
  if (!b || b.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= limit;
}
