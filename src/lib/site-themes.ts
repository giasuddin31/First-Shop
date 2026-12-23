// হেডার, ক্যাটাগরি সাইডবার ও ফুটারের রেডি কালার থিম — অ্যাডমিন > কালার থিম থেকে বাছাই হয়।
// নতুন থিম যোগ করতে এখানে একটা লাইন যোগ করুন (npm test লেখা পড়া যায় কি না মেপে দেখে)।
// "classic" = সাইটের আগের ডিজাইন; এতে কোনো রং বসে না।

export type SiteTheme = {
  id: string;
  name: string;
  /** উপরের ঘোষণা বার */
  bar: string;
  barText: string;
  /** লোগো ও সার্চের মূল হেডার; ক্যাটাগরি সাইডবার ও মোবাইল মেনুও এই রঙে */
  header: string;
  headerText: string;
  /** হেডারের নিচের মেনু */
  nav: string;
  navText: string;
  /** অর্ডার ও সার্চ বোতাম, আর সাইডবারে এখন যে ক্যাটাগরিতে আছেন */
  button: string;
  buttonText: string;
  footer: string;
  footerText: string;
  footerTitle: string;
};

export const CLASSIC = "classic";

export const SITE_THEMES: SiteTheme[] = [
  { id: "forest", name: "গাঢ় সবুজ", bar: "#0c2e1d", barText: "#ffffff", header: "#14532d", headerText: "#ffffff", nav: "#e8f5ec", navText: "#14532d", button: "#c2410c", buttonText: "#ffffff", footer: "#0f3d22", footerText: "#d5e8db", footerTitle: "#ffffff" },
  { id: "royal", name: "রয়্যাল ব্লু", bar: "#172554", barText: "#ffffff", header: "#1d4ed8", headerText: "#ffffff", nav: "#eaf1ff", navText: "#1e3a8a", button: "#facc15", buttonText: "#1f2937", footer: "#172554", footerText: "#cfdcff", footerTitle: "#ffffff" },
  { id: "navy-gold", name: "নেভি ও গোল্ড", bar: "#d4a72c", barText: "#111c33", header: "#111c33", headerText: "#ffffff", nav: "#1c2b4a", navText: "#f3e3b0", button: "#d4a72c", buttonText: "#111c33", footer: "#111c33", footerText: "#c9d2e3", footerTitle: "#f0c75e" },
  { id: "crimson", name: "উজ্জ্বল লাল", bar: "#7f1d1d", barText: "#ffffff", header: "#c81e1e", headerText: "#ffffff", nav: "#fff0f0", navText: "#8f1d1d", button: "#1f2937", buttonText: "#ffffff", footer: "#7f1d1d", footerText: "#fbdcdc", footerTitle: "#ffffff" },
  { id: "maroon", name: "মেরুন ও ক্রিম", bar: "#f3e3c8", barText: "#5c1228", header: "#6b1530", headerText: "#fdf3e1", nav: "#fbf3e4", navText: "#6b1530", button: "#f0c98a", buttonText: "#4a0f20", footer: "#4a0f20", footerText: "#ecd5cf", footerTitle: "#f7dcae" },
  { id: "purple", name: "রাজকীয় বেগুনি", bar: "#3b0764", barText: "#ffffff", header: "#6b21a8", headerText: "#ffffff", nav: "#f6edfd", navText: "#581c87", button: "#fbbf24", buttonText: "#2e0550", footer: "#3b0764", footerText: "#e6d3f7", footerTitle: "#ffffff" },
  { id: "teal", name: "টিল", bar: "#083b3a", barText: "#ffffff", header: "#0f6b68", headerText: "#ffffff", nav: "#e5f5f4", navText: "#0b4f4d", button: "#ffb340", buttonText: "#22303a", footer: "#083b3a", footerText: "#cbe6e4", footerTitle: "#ffffff" },
  { id: "black", name: "কালো ও কমলা", bar: "#ff8a1f", barText: "#18181b", header: "#18181b", headerText: "#ffffff", nav: "#27272a", navText: "#f4f4f5", button: "#ff8a1f", buttonText: "#18181b", footer: "#18181b", footerText: "#d4d4d8", footerTitle: "#ffa552" },
  { id: "pink", name: "গোলাপি", bar: "#831843", barText: "#ffffff", header: "#be185d", headerText: "#ffffff", nav: "#fdeef5", navText: "#9d174d", button: "#ffd166", buttonText: "#5b1033", footer: "#701a3e", footerText: "#f9d7e6", footerTitle: "#ffffff" },
  { id: "sky", name: "হালকা আকাশি", bar: "#0369a1", barText: "#ffffff", header: "#e0f2fe", headerText: "#0c4a6e", nav: "#ffffff", navText: "#0c4a6e", button: "#0369a1", buttonText: "#ffffff", footer: "#d3ebfa", footerText: "#1e4a63", footerTitle: "#0c4a6e" },
];

/** ভুল বা পুরোনো id হলে null — তখন আগের ডিজাইনই দেখায়, সাইট ভাঙে না */
export function siteTheme(id: string | null | undefined): SiteTheme | null {
  return SITE_THEMES.find((t) => t.id === id) ?? null;
}

/** globals.css-এর [data-site-theme] নিয়মগুলো এই ভ্যারিয়েবলগুলো পড়ে */
export function themeVars(t: SiteTheme): Record<string, string> {
  return {
    "--t-bar": t.bar, "--t-bar-text": t.barText,
    "--t-header": t.header, "--t-header-text": t.headerText,
    "--t-nav": t.nav, "--t-nav-text": t.navText,
    "--t-button": t.button, "--t-button-text": t.buttonText,
    "--t-footer": t.footer, "--t-footer-text": t.footerText, "--t-footer-title": t.footerTitle,
  };
}
