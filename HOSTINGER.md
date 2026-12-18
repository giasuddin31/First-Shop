# Hostinger-এ শপ লাইভ করার গাইড (ধাপে ধাপে)

এই গাইড মেনে চললে Hostinger-এর সাধারণ হোস্টিং প্ল্যানে (Premium / Grow / Scale ইত্যাদি) শপটা নিজের ডোমেইনে, https সহ, চালু করতে পারবেন।
কোনো কমান্ড লিখতে হবে না — সব hPanel (Hostinger-এর কন্ট্রোল প্যানেল) থেকে ক্লিক করে।

মোট সময়: ৩০-৪৫ মিনিট (ডোমেইন চালু হতে কখনো কয়েক ঘণ্টা লাগে)।

---

## ১. কোন প্ল্যান চলবে

এই শপ **Next.js (Node.js) + MySQL** দিয়ে চলে। Hostinger-এর যে প্ল্যানে **"Web App / Node.js"** আছে, সেটাতেই চলবে:

| প্ল্যান | চলবে? | মন্তব্য |
|---|---|---|
| **Premium** (Web hosting) | ✅ | শুধু শপের জন্য যথেষ্ট — 2 GB RAM, ৩টা সাইট, ফ্রি ডোমেইন |
| Business / Unlimited / Pro | ✅ | বেশি RAM/CPU, বেশি ভিজিটরে ভালো |
| **Grow / Scale** (বান্ডেল) | ✅ | ওয়েব অ্যাপ হোস্টিং আছে, সাথে ইমেইল, মার্কেটিং ইত্যাদি — দাম বেশি |
| **Launch** (বান্ডেল) | ❌ | ওয়েব অ্যাপ হোস্টিং নেই — কিনবেন না |
| VPS (KVM 1/2) | ✅ | নিজে সার্ভার চালাতে চাইলে — নিচে "VPS দিয়ে" অংশ দেখুন |

> প্ল্যান কেনার সময় ১২ মাস বা তার বেশি নিলে সাধারণত **১ বছরের ফ্রি ডোমেইন** পাওয়া যায়।

---

## ২. ডোমেইন নিন

1. প্ল্যান কেনার পর hPanel → **Domains** → ফ্রি ডোমেইন ক্লেইম করুন (যেমন `myshop.com`), অথবা নতুন ডোমেইন কিনুন।
2. ডোমেইন Hostinger থেকে নিলে DNS নিয়ে কিছু করতে হবে না — পরের ধাপে সাইট বানানোর সময় শুধু ডোমেইনটা বেছে নেবেন।
   (অন্য জায়গা থেকে কেনা ডোমেইন হলে hPanel যে Nameserver দেখায়, ডোমেইনের রেজিস্ট্রারে সেগুলো বসাতে হবে।)

---

## ৩. শপটাকে "Web App" হিসেবে যোগ করুন

1. hPanel → **Websites** → **Add website** (বা **Create site**) → **Web App** (কোথাও লেখা থাকে "Push your code, we host it")।
2. **Connect a domain**: আপনার ডোমেইন বেছে নিন → **Next**।
   (ডোমেইন এখনো রেডি না হলে **Continue with temporary domain** — পরে বদলানো যাবে।)
3. **Deploy your web app** → **Import your Git repository** → **Connect with GitHub** → GitHub-এ **Authorize** করুন।
4. রিপোজিটরি তালিকা থেকে **`first-shop`** বেছে নিন → **Next**।
5. **Build settings** এভাবে দিন:

   | ঘর | মান |
   |---|---|
   | Framework preset | **Next.js** |
   | Branch | `main` |
   | Node version | **22** |
   | Package manager | **npm** |
   | Build command / Build script | **`build:hostinger`** (ঘরে পুরো কমান্ড চাইলে: `npm run build:hostinger`) |
   | Output directory | `.next` |
   | Entry file | খালি রাখুন |

6. **Environment variables** অংশে এখনই কিছু না দিলেও চলবে — শুধু এগুলো দিন (বাকিগুলো ধাপ ৫-এ):

   ```
   SITE_URL=https://myshop.com
   UPLOAD_DIR=~/shop-uploads
   ADMIN_EMAIL=আপনার-ইমেইল@gmail.com
   ADMIN_PASSWORD=একটা-শক্ত-পাসওয়ার্ড-123
   ```

   - `SITE_URL`-এ নিজের ডোমেইন দিন (https সহ, শেষে `/` ছাড়া)।
   - `UPLOAD_DIR=~/shop-uploads` অবশ্যই দিন — না দিলে আপডেট (Redeploy) করার সময় আপলোড করা ছবি মুছে যাবে।
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` দিয়ে অ্যাডমিন প্যানেলে লগইন করবেন। পাসওয়ার্ডে বড় হাতের, ছোট হাতের অক্ষর ও সংখ্যা রাখুন।

7. **Continue** → **Deploy**। প্রথমবার ডাটাবেস ছাড়াই বিল্ড হবে (লগে "ডাটাবেস সেট করা নেই" সতর্কবার্তা দেখাবে — এটা স্বাভাবিক)।

---

## ৪. MySQL ডাটাবেস বানান

1. hPanel → **Websites** → আপনার শপের পাশে **Dashboard / Manage** → বাম মেনু **Databases → Management** (বা "MySQL Databases")।
2. **Create a new MySQL database and database user**:
   - Database name: `shop` → Hostinger নিজে আগে একটা অংশ জুড়ে দেবে, যেমন `u123456789_shop`
   - Username: `shop` → হবে `u123456789_shop`
   - Password: একটা শক্ত পাসওয়ার্ড (লিখে রাখুন)
3. **Create** চাপুন। তালিকায় যে **পূর্ণ নাম**, **পূর্ণ ইউজারনেম** আর **MySQL host** দেখাবে (সাধারণত `localhost`), সেগুলো লিখে রাখুন।

---

## ৫. ডাটাবেসের তথ্য দিয়ে আবার ডিপ্লয়

1. শপের Dashboard → বাম মেনু **Environment variables** → এগুলো যোগ করুন (নিজের মান দিয়ে):

   ```
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=u123456789_shop
   DB_USER=u123456789_shop
   DB_PASSWORD=ধাপ-৪-এর-পাসওয়ার্ড
   ```

   (ধাপ ৩-এর `SITE_URL`, `UPLOAD_DIR`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` আছে কি না দেখে নিন।)
2. **Save** → উপরে **Redeploy** চাপুন।
3. এবার বিল্ড নিজে থেকেই করবে:
   - ডাটাবেসের সব টেবিল বানাবে
   - আপনার অ্যাডমিন অ্যাকাউন্ট, ১১০টা ক্যাটাগরি, ডেলিভারি চার্জ, পেজ, ব্যানার বসাবে
   - শুরুর **২২৮টা প্রোডাক্ট ছবিসহ** বসাবে (শুধু প্রথমবার)
   
   ৫-১০ মিনিট লাগতে পারে। বিল্ড লগে ✓ চিহ্নগুলো দেখবেন।
4. শেষ হলে **Open site** চাপুন।

> বিল্ড লগে **"P1000: Authentication failed"** বা **"ডাটাবেস টেবিল তৈরি/আপডেট ব্যর্থ"** দেখালে ডাটাবেসের নাম/ইউজার/পাসওয়ার্ড/হোস্ট আবার মিলিয়ে দেখুন (পূর্ণ নাম `u123456789_...` সহ)।

---

## ৬. SSL (https) ও প্রথম লগইন

1. Hostinger নিজে থেকেই ফ্রি SSL দেয়। চালু না হলে: Dashboard → **Security → SSL** → আপনার ডোমেইনে **Install / Activate**।
2. `https://আপনার-ডোমেইন/admin`-এ যান → ধাপ ৩-এর `ADMIN_EMAIL` ও `ADMIN_PASSWORD` দিয়ে লগইন।
3. **আমার অ্যাকাউন্ট** থেকে পাসওয়ার্ড বদলান ও **2FA (Google Authenticator)** চালু করুন।
4. **সেটিংস**-এ দোকানের নাম, ফোন, WhatsApp, ঠিকানা, লোগো, সোশ্যাল লিংক ঠিক করুন। দরকার হলে ডেলিভারি চার্জ, কুরিয়ার API, Facebook Pixel ইত্যাদি।

### টেস্ট করে দেখুন
- [ ] মোবাইল ও কম্পিউটারে হোমপেজ খুলছে, ব্রাউজারে 🔒 দেখাচ্ছে
- [ ] প্রোডাক্টের ছবি দেখা যাচ্ছে
- [ ] একটা প্রোডাক্টে **Order Now** → ফর্ম পূরণ → থ্যাংক-ইউ পেজ আসছে
- [ ] অ্যাডমিন → **অর্ডার**-এ সেই অর্ডার দেখা যাচ্ছে (পরে ক্যান্সেল করে দিন)
- [ ] অ্যাডমিন থেকে কোনো প্রোডাক্টে নতুন ছবি আপলোড করলে সাইটে দেখা যাচ্ছে
- [ ] একবার **Redeploy** করার পরও সেই আপলোড করা ছবি আছে (না থাকলে `UPLOAD_DIR` ঠিক নেই)
- [ ] বাংলা/English সুইচ কাজ করছে

---

## ৭. নিয়মিত কাজ

| কাজ | কী করবেন |
|---|---|
| **কোড আপডেট** (নতুন ফিচার) | GitHub-এর `main`-এ নতুন কোড এলে Hostinger নিজে থেকেই আবার ডিপ্লয় করে। হাতে করতে: Dashboard → **Redeploy**। অর্ডার, প্রোডাক্ট, ছবি কিছুই মোছে না। |
| **সাইট রিস্টার্ট** | Dashboard → **Redeploy**-এর পাশে ⋮ → **Restart** |
| **ব্যাকআপ** | Dashboard → **Files → Backups**: Hostinger প্রতিদিন/প্রতি সপ্তাহে ব্যাকআপ রাখে (প্ল্যান অনুযায়ী)। মাঝে মাঝে **Databases → phpMyAdmin → Export** দিয়ে ডাটাবেসের কপি নিজের কম্পিউটারে রাখুন। |
| **ছবির ব্যাকআপ** | **File Manager**-এ হোম ফোল্ডারের `shop-uploads` ফোল্ডারটা মাঝে মাঝে ডাউনলোড করে রাখুন |

---

## ৮. অ্যাডমিন পাসওয়ার্ড ভুলে গেলে / অ্যাকাউন্ট লক হলে

1. Dashboard → **Environment variables** → যোগ করুন:
   ```
   ADMIN_EMAIL=আপনার-অ্যাডমিন-ইমেইল
   ADMIN_RESET_PASSWORD=নতুন-শক্ত-পাসওয়ার্ড-123
   ```
2. **Redeploy** করুন। বিল্ড লগে "পাসওয়ার্ড রিসেট হয়েছে" দেখাবে — লক খুলে যাবে, 2FA বন্ধ হবে।
3. নতুন পাসওয়ার্ড দিয়ে লগইন করুন, তারপর **`ADMIN_RESET_PASSWORD` মুছে দিন** (না মুছলে প্রতিবার ডিপ্লয়ে আবার রিসেট হবে)।

---

## ৯. সমস্যা ও সমাধান

| সমস্যা | সমাধান |
|---|---|
| সাইট খুললে এরর / "Application error" | ডাটাবেসের Environment variables (ধাপ ৫) দিয়ে Redeploy করেছেন কি না দেখুন। Dashboard-এ **Deployments / Logs** খুলে লাল লেখা দেখুন। |
| বিল্ড ১৫ মিনিটে আটকে যায় | আবার Redeploy করুন। বারবার হলে প্ল্যান Business/Unlimited-এ আপগ্রেড বিবেচনা করুন। |
| ডোমেইন খুললে Hostinger-এর পার্কিং পেজ | ডোমেইন সংযুক্ত হতে সময় লাগছে (কয়েক ঘণ্টা পর্যন্ত)। বাইরের ডোমেইন হলে Nameserver ঠিক আছে কি না দেখুন। |
| Redeploy-এর পর আপলোড করা ছবি নেই | `UPLOAD_DIR=~/shop-uploads` দেওয়া নেই। দিয়ে Restart করুন, তারপর ছবি আবার আপলোড করুন। |
| Cloudflare ব্যবহার করলে | SSL মোড **Full (strict)**, আর Environment variables-এ `TRUST_CLOUDFLARE=1` |

---

## ১০. VPS দিয়ে (ঐচ্ছিক — নিজে সার্ভার চালাতে চাইলে)

Hostinger **VPS KVM 1 বা KVM 2** কিনলে এক কমান্ডে সব হয় (ডাটাবেস, ফ্রি SSL, ফায়ারওয়াল, প্রতিদিন রাত ৩টার অটো ব্যাকআপ)।

1. VPS সেটআপে OS হিসেবে শুধু **"Ubuntu 24.04"** (Plain OS) নিন — Docker/Traefik/CyberPanel টেমপ্লেট নেবেন না।
2. ডোমেইনের DNS-এ দুটো **A** রেকর্ড (`@` ও `www`) VPS-এর IP-তে দিন (পুরনো A/CNAME মুছে)।
3. hPanel → VPS → **Browser terminal** খুলে পেস্ট করুন:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/giasuddin31/first-shop/main/deploy/install.sh -o install.sh && sudo bash install.sh
   ```
4. ডোমেইন আর অ্যাডমিন ইমেইল জিজ্ঞেস করবে; শেষে অ্যাডমিন লিংক ও পাসওয়ার্ড দেখাবে।

- ডোমেইন পরে যোগ: `sudo bash /opt/shop/deploy/set-domain.sh myshop.com`
- কোড আপডেট: আবার `sudo bash install.sh`
- পাসওয়ার্ড ভুলে গেলে: `sudo bash /opt/shop/deploy/reset-admin-password.sh`
- ব্যাকআপ থেকে ফেরত: `cd /opt/shop && gunzip -c backups/db_<তারিখ>.sql.gz | docker compose exec -T db sh -c 'mariadb -u shop -p"$MARIADB_PASSWORD" shop'`

---

## মনে রাখবেন
- ডাটাবেস ও অ্যাডমিন পাসওয়ার্ড কাউকে দেবেন না।
- অর্ডারের ইমেইল নোটিফিকেশন চাইলে অ্যাডমিন → সেটিংসে SMTP দিন (Hostinger Email বা Gmail App Password)। না দিলেও শপ চলবে।
- হোস্টিং-এর রিনিউয়াল তারিখ খেয়াল রাখুন — hPanel-এ **Auto-renew** চালু রাখা ভালো।
