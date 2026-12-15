import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { getLang } from "@/lib/i18n/server";

// Hind Siliguri ফন্ট প্রজেক্টের ভেতরেই রাখা (src/app/fonts) — বিল্ডের সময় Google-এ যেতে হয় না
const bn = localFont({
  src: [
    { path: "./fonts/hind-siliguri-bengali-400-normal.woff2", weight: "400" },
    { path: "./fonts/hind-siliguri-bengali-500-normal.woff2", weight: "500" },
    { path: "./fonts/hind-siliguri-bengali-600-normal.woff2", weight: "600" },
    { path: "./fonts/hind-siliguri-bengali-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-bn",
  display: "swap",
});
const latin = localFont({
  src: [
    { path: "./fonts/hind-siliguri-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/hind-siliguri-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/hind-siliguri-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/hind-siliguri-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-latin",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={await getLang()} className={`${latin.variable} ${bn.variable}`}>
      <body>{children}</body>
    </html>
  );
}
