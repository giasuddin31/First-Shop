/** Play Store অ্যাপের স্থায়ী আইডি — android/app/build.gradle-এর applicationId-এর সাথে মিলতে হবে; পাবলিশের পর আর বদলানো যায় না */
export const ANDROID_PACKAGE = "com.nittosongsar.shop";

/** পেস্ট করা লেখা থেকে SHA-256 ফিঙ্গারপ্রিন্টগুলো বের করে (কোলন থাক বা না থাক, একাধিক হলেও) */
export function parseFingerprints(raw: string): string[] {
  const found = raw.match(/\b(?:[0-9a-f]{2}:){31}[0-9a-f]{2}\b|\b[0-9a-f]{64}\b/gi) ?? [];
  return [...new Set(found.map((f) => f.replace(/:/g, "").toUpperCase().match(/../g)!.join(":")))];
}
