import { suggestFor } from "@/lib/catalog";
import { asLang, localize } from "@/lib/i18n";

/** কার্ট/চেকআউটে: কার্টের প্রোডাক্টের সাথে সাজেস্টেড প্রোডাক্ট (?ids=a,b,c) */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ids = (q.get("ids") || "").split(",").map((x) => x.trim()).filter((x) => /^[a-z0-9]{10,40}$/i.test(x)).slice(0, 30);
  const products = localize(asLang(q.get("lang")), await suggestFor(ids, 10));
  return Response.json({ products }, { headers: { "cache-control": "public, max-age=60" } });
}
