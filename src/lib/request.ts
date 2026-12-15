import { headers } from "next/headers";

export async function clientInfo() {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = h.get("cf-connecting-ip") || fwd || h.get("x-real-ip") || "0.0.0.0";
  return { ip, userAgent: h.get("user-agent") || "" };
}
