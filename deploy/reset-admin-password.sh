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

# seed স্ক্রিপ্টই রিসেট করে (Hostinger-এও একই পথ — HOSTINGER.md দেখুন)
OUT="$(docker compose run --rm --no-deps -T -e ADMIN_EMAIL="$EMAIL" -e ADMIN_RESET_PASSWORD="$NEWPW" migrate npm run --silent db:seed 2>&1)" \
  || { printf '%s\n' "$OUT"; echo "পাসওয়ার্ড বদলানো যায়নি (উপরের এরর দেখুন)"; exit 1; }
if ! printf '%s' "$OUT" | grep -q "রিসেট হয়েছে"; then echo "এই ইমেইলে কোনো অ্যাডমিন নেই: $EMAIL"; exit 1; fi

if [ "$EMAIL" = "$(printf '%s' "${ADMIN_EMAIL:-}" | tr 'A-Z' 'a-z')" ]; then
  sed -i "s#^ADMIN_PASSWORD=.*#ADMIN_PASSWORD=$NEWPW#" .env
fi
echo
echo "  পাসওয়ার্ড বদলানো হয়েছে।"
echo "  ইমেইল:     $EMAIL"
echo "  পাসওয়ার্ড:  $NEWPW"
echo "  লগইন করে 'আমার অ্যাকাউন্ট' থেকে নিজের পাসওয়ার্ড দিন ও 2FA আবার চালু করুন।"
