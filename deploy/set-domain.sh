#!/usr/bin/env bash
# ডোমেইন যোগ/বদল:  sudo bash /opt/shop/deploy/set-domain.sh yourshop.com
# আগে ডোমেইনের DNS-এ A রেকর্ড (@ ও www) সার্ভারের IP-তে দিন, তারপর এটা চালান।
set -euo pipefail
cd "$(dirname "$0")/.."
D="$(printf '%s' "${1:-}" | tr 'A-Z' 'a-z' | sed -E 's#^https?://##; s#^www\.##; s#/.*$##')"
[ -n "$D" ] || { echo "ব্যবহার: sudo bash deploy/set-domain.sh yourshop.com"; exit 1; }
[ -f .env ] || { echo ".env পাওয়া যায়নি — আগে install.sh চালান"; exit 1; }
setv() { grep -q "^$1=" .env && sed -i "s#^$1=.*#$1=$2#" .env || echo "$1=$2" >> .env; }
setv DOMAIN "$D"
setv SITE_ADDRESS "\"$D, www.$D\""
setv SITE_URL "https://$D"
docker compose up -d app caddy
echo "হয়ে গেছে। কয়েক মিনিটের মধ্যে https://$D চালু হবে (SSL নিজে থেকে নেবে)।"
