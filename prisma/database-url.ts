// ডাটাবেস কানেকশন — দুইভাবে দেওয়া যায়:
//  ১) DATABASE_URL="mysql://ইউজার:পাসওয়ার্ড@হোস্ট:3306/ডাটাবেস"
//  ২) আলাদা আলাদা: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
//     (Hostinger-এ এটাই সহজ — পাসওয়ার্ডে @ : / # থাকলেও সমস্যা হয় না)
export function databaseUrl(env: Record<string, string | undefined> = process.env): string | undefined {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = env;
  if (!DB_NAME || !DB_USER) return undefined;
  const e = encodeURIComponent;
  return `mysql://${e(DB_USER)}:${e(DB_PASSWORD ?? "")}@${DB_HOST || "localhost"}:${DB_PORT || "3306"}/${e(DB_NAME)}`;
}
