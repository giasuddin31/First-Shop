#!/usr/bin/env bash
# অ্যাডমিন পাসওয়ার্ড ভুলে গেলে বা অ্যাকাউন্ট লক হয়ে গেলে:
#   sudo bash /opt/shop/deploy/reset-admin-password.sh            (.env-এর ADMIN_EMAIL-এর জন্য)
#   sudo bash /opt/shop/deploy/reset-admin-password.sh you@mail.com
# নতুন শক্ত পাসওয়ার্ড বানিয়ে দেখায়, লক খুলে দেয়, 2FA বন্ধ করে, আর সব পুরনো লগইন সেশন মুছে দেয়।
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { echo ".env পাওয়া যায়নি — আগে install.sh চালান"; exit 1; }
set -a; . ./.env; set +a

EMAIL="$(printf '%s' "${1:-${ADMIN_EMAIL:-}}" | tr 'A-Z' 'a-z' | tr -d '[:space:]')"
[ -n "$EMAIL" ] || { echo "ব্যবহার: sudo bash deploy/reset-admin-password.sh you@mail.com"; exit 1; }
NEWPW="Shop$(openssl rand -hex 3)A$(openssl rand -base64 12 | tr -dc 'a-zA-Z0-9' | head -c 10)9"

read -r -d '' JS <<'NODE' || true
import pg from "pg";
import bcrypt from "bcryptjs";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL.replace(/\?.*$/, "") });
await c.connect();
const hash = await bcrypt.hash(process.env.RESET_PASSWORD, 12);
const r = await c.query(
  `UPDATE "User" SET "passwordHash"=$1, "failedAttempts"=0, "lockedUntil"=NULL, "active"=true,
          "totpEnabled"=false, "totpSecret"=NULL
    WHERE lower("email")=$2 RETURNING "id"`,
  [hash, process.env.RESET_EMAIL],
);
if (!r.rowCount) { await c.end(); console.error("NOT_FOUND"); process.exit(2); }
await c.query(`DELETE FROM "Session" WHERE "userId"=$1`, [r.rows[0].id]);
await c.end();
NODE

set +e
docker compose run --rm --no-deps -T -e RESET_EMAIL="$EMAIL" -e RESET_PASSWORD="$NEWPW" migrate node --input-type=module -e "$JS"
CODE=$?
set -e
if [ "$CODE" = 2 ]; then echo "এই ইমেইলে কোনো অ্যাডমিন নেই: $EMAIL"; exit 1; fi
[ "$CODE" = 0 ] || { echo "পাসওয়ার্ড বদলানো যায়নি (উপরের এরর দেখুন)"; exit 1; }

if [ "$EMAIL" = "$(printf '%s' "${ADMIN_EMAIL:-}" | tr 'A-Z' 'a-z')" ]; then
  sed -i "s#^ADMIN_PASSWORD=.*#ADMIN_PASSWORD=$NEWPW#" .env
fi
echo
echo "  পাসওয়ার্ড বদলানো হয়েছে।"
echo "  ইমেইল:     $EMAIL"
echo "  পাসওয়ার্ড:  $NEWPW"
echo "  লগইন করে 'আমার অ্যাকাউন্ট' থেকে নিজের পাসওয়ার্ড দিন ও 2FA আবার চালু করুন।"
