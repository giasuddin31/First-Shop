#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# এক কমান্ডে VPS-এ শপ চালু করা (Ubuntu 22.04 / 24.04)
#
#   curl -fsSL https://raw.githubusercontent.com/giasuddin31/first-shop/main/deploy/install.sh -o install.sh && sudo bash install.sh
#
# যা করে: Docker ইনস্টল → কোড নামানো → পাসওয়ার্ড বানিয়ে .env তৈরি →
#          ফায়ারওয়াল চালু → সাইট, ডাটাবেস, SSL ও অটো ব্যাকআপ চালু।
# আবার চালালে শুধু কোড আপডেট করে সাইট রিস্টার্ট করে (ডেটা মোছে না)।
# ─────────────────────────────────────────────────────────────
set -euo pipefail

REPO="${REPO:-https://github.com/giasuddin31/first-shop.git}"
DIR="${DIR:-/opt/shop}"

say() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mসমস্যা: %s\033[0m\n' "$*" >&2; exit 1; }
ask() { local a; read -r -p "$1" a </dev/tty || true; printf '%s' "$a"; }

[ "$(id -u)" -eq 0 ] || die "root হিসেবে চালান: sudo bash install.sh"
command -v apt-get >/dev/null || die "এই স্ক্রিপ্ট Ubuntu/Debian সার্ভারের জন্য"

say "প্রয়োজনীয় সফটওয়্যার ইনস্টল হচ্ছে"
apt-get update -qq
apt-get install -y -qq git curl ufw openssl >/dev/null

if ! command -v docker >/dev/null; then
  say "Docker ইনস্টল হচ্ছে"
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker >/dev/null 2>&1 || true

# RAM কম হলে বিল্ডের সময় যেন আটকে না যায় — ২GB swap
if [ "$(free -m | awk '/Mem:/{print $2}')" -lt 3500 ] && ! swapon --show | grep -q .; then
  say "২GB swap যোগ হচ্ছে (কম RAM-এর সার্ভারের জন্য)"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

if [ -d "$DIR/.git" ]; then
  say "কোড আপডেট হচ্ছে"
  git -C "$DIR" pull --ff-only
else
  say "কোড নামানো হচ্ছে"
  git clone --depth 1 "$REPO" "$DIR"
fi
cd "$DIR"

NEW_INSTALL=0
if [ ! -f .env ]; then
  NEW_INSTALL=1
  say "প্রথমবার সেটআপ — দুটো প্রশ্ন"
  DOMAIN_IN="$(ask 'ডোমেইন (যেমন myshop.com) — এখনো না থাকলে শুধু Enter চাপুন: ')"
  DOMAIN_IN="$(printf '%s' "$DOMAIN_IN" | tr 'A-Z' 'a-z' | sed -E 's#^https?://##; s#^www\.##; s#/.*$##; s/[[:space:]]//g')"
  EMAIL="$(ask 'অ্যাডমিন লগইনের ইমেইল: ')"
  [ -n "$EMAIL" ] || EMAIL="admin@example.com"

  if [ -n "$DOMAIN_IN" ]; then
    DOMAIN="$DOMAIN_IN"; SITE_ADDRESS="$DOMAIN, www.$DOMAIN"; SITE_URL="https://$DOMAIN"
  else
    IP="$(curl -fsS4 --max-time 10 https://api.ipify.org || hostname -I | awk '{print $1}')"
    DOMAIN="$IP"; SITE_ADDRESS=":80"; SITE_URL="http://$IP"
  fi
  ADMIN_PASSWORD="Shop$(openssl rand -hex 3)A$(openssl rand -base64 12 | tr -dc 'a-zA-Z0-9' | head -c 10)9"
  cat > .env <<ENV
DOMAIN=$DOMAIN
SITE_ADDRESS="$SITE_ADDRESS"
SITE_URL=$SITE_URL
POSTGRES_PASSWORD=$(openssl rand -hex 24)
ADMIN_EMAIL=$EMAIL
ADMIN_PASSWORD=$ADMIN_PASSWORD
TRUST_CLOUDFLARE=0
ENV
  chmod 600 .env
fi

say "ফায়ারওয়াল চালু হচ্ছে (শুধু 22, 80, 443 খোলা)"
ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

# 80/443 পোর্ট অন্য কেউ (Traefik, Apache, Nginx, CyberPanel ইত্যাদি) দখল করে থাকলে আমাদের SSL চালু হবে না
if ! docker compose ps -q caddy 2>/dev/null | grep -q . && command -v ss >/dev/null; then
  BUSY="$(ss -ltnpH '( sport = :80 or sport = :443 )' 2>/dev/null || true)"
  if [ -n "$BUSY" ]; then
    printf '%s\n' "$BUSY" >&2
    die "80/443 পোর্ট অন্য একটা প্রোগ্রাম ব্যবহার করছে। Hostinger hPanel → VPS → OS & Panel → Operating System থেকে
       শুধু \"Ubuntu 24.04\" (প্যানেল/ডকার টেমপ্লেট ছাড়া) দিয়ে OS রিইনস্টল করে আবার এই স্ক্রিপ্ট চালান।"
  fi
fi

say "সাইট বিল্ড ও চালু হচ্ছে — প্রথমবার ৫-১০ মিনিট লাগতে পারে"
mkdir -p backups
docker compose up -d --build
docker image prune -f >/dev/null 2>&1 || true

# সাইট সাড়া দেওয়া পর্যন্ত অপেক্ষা
for _ in $(seq 1 60); do
  docker compose exec -T app node -e "fetch('http://localhost:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1 && break
  sleep 3
done

# প্রথমবার: শুরুর প্রোডাক্টগুলো (ছবিসহ) নিজে থেকে বসিয়ে দেওয়া
if [ "$NEW_INSTALL" = 1 ] && [ -f data/nitto-songsar-products.xlsx ]; then
  say "শুরুর প্রোডাক্ট ও ছবি বসানো হচ্ছে (কয়েক মিনিট)"
  docker compose run --rm -T migrate npm run --silent import:products -- data/nitto-songsar-products.xlsx \
    || echo "  প্রোডাক্ট ইমপোর্ট হয়নি — পরে অ্যাডমিন > প্রোডাক্ট > Excel থেকে ইমপোর্ট দিয়ে করুন।"
fi

set -a; . ./.env; set +a
say "সাইট চালু হয়েছে!"
echo "  সাইট:          $SITE_URL"
echo "  অ্যাডমিন:       $SITE_URL/admin"
if [ "$NEW_INSTALL" = 1 ]; then
  echo "  ইমেইল:         $ADMIN_EMAIL"
  echo "  পাসওয়ার্ড:      $ADMIN_PASSWORD"
  echo
  echo "  লগইন করে 'আমার অ্যাকাউন্ট' থেকে পাসওয়ার্ড বদলান ও 2FA চালু করুন।"
  echo "  (পাসওয়ার্ড $DIR/.env ফাইলেও লেখা আছে)"
fi
case "$SITE_URL" in http://*)
  echo
  echo "  ডোমেইন পরে যোগ করতে: sudo bash $DIR/deploy/set-domain.sh yourshop.com" ;;
esac
