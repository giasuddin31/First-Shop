/**
 * Hostinger (বা যেকোনো শেয়ার্ড Node.js হোস্টিং) — বিল্ডের আগে ডাটাবেস রেডি করা।
 * `npm run build:hostinger` এটা চালায়, তারপর `next build`।
 *
 *  ১) ডাটাবেস টেবিল তৈরি/আপডেট (prisma migrate deploy)
 *  ২) ডিফল্ট ডেটা: রোল, অ্যাডমিন, ডেলিভারি জোন, পেজ (আগে থাকলে কিছু বদলায় না)
 *  ৩) একটাও প্রোডাক্ট না থাকলে শুরুর ২২৮টা প্রোডাক্ট ছবিসহ
 *
 * ডাটাবেস এখনো সেট না থাকলে শুধু সতর্কবার্তা দেখিয়ে এগিয়ে যায়, যাতে প্রথম ডিপ্লয় আটকে না যায়।
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import { databaseUrl } from "../prisma/database-url";

if (!databaseUrl()) {
  console.warn("\n⚠️  ডাটাবেস সেট করা নেই (DB_HOST, DB_NAME, DB_USER, DB_PASSWORD) — ডাটাবেস ধাপ বাদ দিয়ে শুধু বিল্ড হচ্ছে।");
  console.warn("   Environment variables-এ ডাটাবেসের তথ্য দিয়ে আবার Redeploy করুন।\n");
  process.exit(0);
}

function run(title: string, cmd: string, args: string[]) {
  console.log(`\n▶ ${title}`);
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) {
    console.error(`\n✖ "${title}" ব্যর্থ হয়েছে। ডাটাবেসের নাম/ইউজার/পাসওয়ার্ড/হোস্ট ঠিক আছে কি না দেখুন।`);
    process.exit(r.status ?? 1);
  }
}

run("ডাটাবেস টেবিল তৈরি/আপডেট", "npx", ["prisma", "migrate", "deploy"]);
run("ডিফল্ট ডেটা", "npm", ["run", "--silent", "db:seed"]);
run("শুরুর প্রোডাক্ট (শুধু প্রথমবার)", "npm", ["run", "--silent", "import:products", "--", "data/nitto-songsar-products.xlsx", "--if-empty"]);
