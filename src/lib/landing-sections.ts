// ল্যান্ডিং পেজ বিল্ডারের রেডি সেকশন — এক ক্লিকে পেজে যোগ হয়, তারপর ভিজুয়াল এডিটরে লেখা/ছবি বদলানো যায়।
// প্রতিটা সেকশনের নিজের <style> ভেতরেই থাকে, তাই যেকোনো পেস্ট করা ডিজাইনের সাথে চলে।

export const LANDING_FONTS: { key: string; name: string; family: string; google?: string }[] = [
  { key: "", name: "সাইটের ফন্ট (Hind Siliguri)", family: "var(--font-bn), var(--font-latin), sans-serif" },
  { key: "noto-sans-bengali", name: "Noto Sans Bengali", family: "'Noto Sans Bengali', sans-serif", google: "Noto+Sans+Bengali:wght@400;600;700" },
  { key: "noto-serif-bengali", name: "Noto Serif Bengali", family: "'Noto Serif Bengali', serif", google: "Noto+Serif+Bengali:wght@400;600;700" },
  { key: "baloo-da-2", name: "Baloo Da 2 (গোল, আকর্ষণীয়)", family: "'Baloo Da 2', sans-serif", google: "Baloo+Da+2:wght@400;600;700" },
  { key: "anek-bangla", name: "Anek Bangla", family: "'Anek Bangla', sans-serif", google: "Anek+Bangla:wght@400;600;700" },
  { key: "tiro-bangla", name: "Tiro Bangla (বইয়ের মতো)", family: "'Tiro Bangla', serif", google: "Tiro+Bangla" },
  { key: "galada", name: "Galada (হাতের লেখা)", family: "'Galada', cursive", google: "Galada" },
  { key: "atma", name: "Atma", family: "'Atma', cursive", google: "Atma:wght@400;600;700" },
  { key: "mina", name: "Mina", family: "'Mina', sans-serif", google: "Mina:wght@400;700" },
];

export function landingFont(key: string | null | undefined) {
  return LANDING_FONTS.find((f) => f.key === (key || "")) ?? LANDING_FONTS[0];
}

/** ফন্টের <link> + CSS — ল্যান্ডিং পেজ ও এডিটরের প্রিভিউ দুই জায়গায় লাগে */
export function landingFontCss(key: string | null | undefined, selector = ".landing-content") {
  const f = landingFont(key);
  if (!f.key) return "";
  return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f.google}&display=swap"><style>${selector}, ${selector} *{font-family:${f.family} !important}</style>`;
}

const S = (css: string, html: string) => `<style>${css}</style>\n${html}`;

export const LANDING_SECTIONS: { key: string; name: string; html: string }[] = [
  {
    key: "video",
    name: "ভিডিও",
    html: S(
      `.lps-video{padding:40px 16px;text-align:center}.lps-video h2{font-size:28px;margin:0 0 16px}.lps-video .frame{max-width:720px;margin:auto;aspect-ratio:16/9;border-radius:12px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.15)}.lps-video iframe{width:100%;height:100%;border:0}`,
      `<section class="lps-video"><h2>ভিডিওতে দেখুন</h2><div class="frame"><iframe src="https://www.youtube.com/embed/VIDEO_ID" allowfullscreen loading="lazy"></iframe></div><p>HTML কোড মোডে VIDEO_ID-এর জায়গায় আপনার YouTube ভিডিওর আইডি দিন।</p></section>`,
    ),
  },
  {
    key: "gallery",
    name: "ছবির গ্যালারি",
    html: S(
      `.lps-gallery{padding:40px 16px;max-width:960px;margin:auto}.lps-gallery h2{text-align:center;font-size:28px;margin:0 0 16px}.lps-gallery .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}@media(min-width:700px){.lps-gallery .grid{grid-template-columns:repeat(4,1fr)}}.lps-gallery img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}`,
      `<section class="lps-gallery"><h2>প্রোডাক্টের ছবি</h2><div class="grid"><img src="https://placehold.co/400x400?text=Photo+1" alt="ছবি ১"><img src="https://placehold.co/400x400?text=Photo+2" alt="ছবি ২"><img src="https://placehold.co/400x400?text=Photo+3" alt="ছবি ৩"><img src="https://placehold.co/400x400?text=Photo+4" alt="ছবি ৪"></div></section>`,
    ),
  },
  {
    key: "reviews",
    name: "কাস্টমার রিভিউ",
    html: S(
      `.lps-reviews{padding:40px 16px;background:#f8fafc}.lps-reviews h2{text-align:center;font-size:28px;margin:0 0 20px}.lps-reviews .grid{max-width:960px;margin:auto;display:grid;gap:14px}@media(min-width:700px){.lps-reviews .grid{grid-template-columns:repeat(3,1fr)}}.lps-reviews .card{background:#fff;border-radius:12px;padding:16px;box-shadow:0 2px 10px rgba(0,0,0,.06)}.lps-reviews .stars{color:#f59e0b;font-size:18px}.lps-reviews b{display:block;margin-top:8px}`,
      `<section class="lps-reviews"><h2>কাস্টমাররা যা বলছেন</h2><div class="grid"><div class="card"><div class="stars">★★★★★</div><p>প্রোডাক্টের মান খুব ভালো, ছবির সাথে হুবহু মিল। ডেলিভারিও দ্রুত পেয়েছি।</p><b>রহিম, ঢাকা</b></div><div class="card"><div class="stars">★★★★★</div><p>দাম অনুযায়ী অসাধারণ। আবার অর্ডার করব।</p><b>সুমি, চট্টগ্রাম</b></div><div class="card"><div class="stars">★★★★★</div><p>হাতে পেয়ে দেখে টাকা দিয়েছি, কোনো ঝামেলা নেই।</p><b>করিম, সিলেট</b></div></div></section>`,
    ),
  },
  {
    key: "faq",
    name: "প্রশ্ন-উত্তর (FAQ)",
    html: S(
      `.lps-faq{padding:40px 16px;max-width:760px;margin:auto}.lps-faq h2{text-align:center;font-size:28px;margin:0 0 16px}.lps-faq details{border:1px solid #e5e7eb;border-radius:10px;padding:12px 16px;margin-bottom:10px;background:#fff}.lps-faq summary{font-weight:700;cursor:pointer}.lps-faq p{margin:8px 0 0}`,
      `<section class="lps-faq"><h2>সাধারণ প্রশ্ন</h2><details open><summary>ডেলিভারি পেতে কতদিন লাগে?</summary><p>ঢাকায় ১-২ দিন, ঢাকার বাইরে ২-৪ দিন।</p></details><details><summary>টাকা কখন দিতে হবে?</summary><p>পণ্য হাতে পেয়ে, দেখে তারপর টাকা দেবেন (ক্যাশ অন ডেলিভারি)।</p></details><details><summary>পছন্দ না হলে ফেরত দেওয়া যাবে?</summary><p>হ্যাঁ, ডেলিভারির সময় সমস্যা থাকলে ফেরত দিতে পারবেন।</p></details></section>`,
    ),
  },
  {
    key: "countdown",
    name: "কাউন্টডাউন টাইমার",
    html: S(
      `.lps-countdown{padding:32px 16px;text-align:center;background:#111827;color:#fff}.lps-countdown h2{font-size:24px;margin:0 0 14px}.lps-countdown [data-lp-countdown]{display:flex;justify-content:center;gap:10px;font-variant-numeric:tabular-nums}.lps-countdown .box{background:#dc2626;border-radius:10px;padding:10px 14px;min-width:64px}.lps-countdown .num{font-size:30px;font-weight:800;display:block}.lps-countdown .lbl{font-size:12px}`,
      `<section class="lps-countdown"><h2>অফার শেষ হতে বাকি</h2><div data-lp-countdown="24h"><div class="box"><span class="num" data-d>00</span><span class="lbl">দিন</span></div><div class="box"><span class="num" data-h>00</span><span class="lbl">ঘণ্টা</span></div><div class="box"><span class="num" data-m>00</span><span class="lbl">মিনিট</span></div><div class="box"><span class="num" data-s>00</span><span class="lbl">সেকেন্ড</span></div></div><p style="margin-top:12px;font-size:13px;opacity:.7">HTML কোডে data-lp-countdown="24h" (প্রতি ভিজিটরের জন্য ২৪ ঘণ্টা) বা নির্দিষ্ট সময় "2026-12-31T23:59" দিন।</p></section>`,
    ),
  },
  {
    key: "guarantee",
    name: "গ্যারান্টি / ভরসা",
    html: S(
      `.lps-guarantee{padding:40px 16px}.lps-guarantee .grid{max-width:960px;margin:auto;display:grid;grid-template-columns:repeat(2,1fr);gap:12px}@media(min-width:700px){.lps-guarantee .grid{grid-template-columns:repeat(4,1fr)}}.lps-guarantee .item{text-align:center;border:2px solid #16a34a;border-radius:12px;padding:16px;background:#f0fdf4}.lps-guarantee .ic{font-size:32px}.lps-guarantee b{display:block;margin-top:6px}`,
      `<section class="lps-guarantee"><div class="grid"><div class="item"><div class="ic">💵</div><b>ক্যাশ অন ডেলিভারি</b><span>দেখে তারপর টাকা</span></div><div class="item"><div class="ic">🚚</div><b>দ্রুত ডেলিভারি</b><span>সারা বাংলাদেশে</span></div><div class="item"><div class="ic">🔄</div><b>সহজ রিটার্ন</b><span>পছন্দ না হলে ফেরত</span></div><div class="item"><div class="ic">✅</div><b>১০০% অরিজিনাল</b><span>মানের গ্যারান্টি</span></div></div></section>`,
    ),
  },
  {
    key: "cta",
    name: "অর্ডার বাটন",
    html: S(
      `.lps-cta{padding:28px 16px;text-align:center}.lps-cta a{display:inline-block;background:#f97316;color:#fff;font-size:22px;font-weight:800;padding:14px 36px;border-radius:999px;text-decoration:none;box-shadow:0 6px 18px rgba(249,115,22,.4)}`,
      `<section class="lps-cta"><a href="#order">এখনই অর্ডার করুন</a></section>`,
    ),
  },
];
