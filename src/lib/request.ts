import { headers } from "next/headers";

/**
 * কাস্টমারের আসল IP বের করা।
 * Caddy নিজে X-Forwarded-For বসায় (বাইরের পাঠানো মান মুছে দেয়), তাই সেটাই ভরসা।
 * Cloudflare ব্যবহার করলে .env-এ TRUST_CLOUDFLARE=1 দিন, তখন CF-Connecting-IP নেওয়া হবে।
 * (না দিলে কেউ নকল হেডার পাঠিয়ে IP ব্লক এড়াতে পারত।)
 */
export async function clientInfo() {
  const h = await headers();
  const cf = process.env.TRUST_CLOUDFLARE === "1" ? h.get("cf-connecting-ip") : null;
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = cf || fwd || h.get("x-real-ip") || "0.0.0.0";
  return { ip: ip.slice(0, 64), userAgent: (h.get("user-agent") || "").slice(0, 400) };
}
