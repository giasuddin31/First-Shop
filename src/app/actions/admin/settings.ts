"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_SETTINGS, saveSetting, type SettingKey } from "@/lib/settings";
import { isDraftSetting, saveSettingDraft } from "@/lib/draft";
import type { Permission } from "@/lib/permissions";

const PERM: Record<SettingKey, Permission> = {
  general: "settings.edit",
  checkout: "settings.edit",
  notifications: "settings.edit",
  courier: "settings.edit",
  rewards: "settings.edit",
  app: "settings.edit",
  inventory: "products.edit",
  tracking: "tracking.edit",
  theme: "settings.edit",
  home: "content.edit",
  footer: "content.edit",
  fraud: "blocklist.edit",
  profit: "profit.view",
  ads: "ads.manage",
  integrations: "integrations.manage",
};

/** ফর্মের ঘরগুলো সেটিংসের key অনুযায়ী পড়ে সেভ করে (checkbox → true/false, সংখ্যা → number) */
export async function saveSettingsForm(form: FormData) {
  const key = String(form.get("_key")) as SettingKey;
  const back = String(form.get("_back") || "/admin/settings");
  if (!(key in DEFAULT_SETTINGS)) return;
  await requireAdmin(PERM[key]);
  const defaults = DEFAULT_SETTINGS[key] as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, def] of Object.entries(defaults)) {
    if (typeof def === "boolean") out[k] = form.get(k) === "on";
    else if (!form.has(k)) continue;
    else if (typeof def === "number") out[k] = Number(form.get(k)) || 0;
    else if (Array.isArray(def)) {
      try { out[k] = JSON.parse(String(form.get(k))); } catch {}
    } else out[k] = String(form.get(k) ?? "").trim().slice(0, 20000);
  }
  // যে ঘরগুলো ফর্মে নেই সেগুলোর বুলিয়ান মান বদলাবে না
  for (const [k, def] of Object.entries(defaults)) if (typeof def === "boolean" && !form.has(`_has_${k}`)) delete out[k];
  const to = (param: string) => `${back}${back.includes("?") ? "&" : "?"}${param}`;
  // হোমপেজে দেখা যায় এমন সেটিংস আগে খসড়ায় জমা হয়, "হোমপেজে আপডেট করুন" চাপলে লাইভ হয়
  if (isDraftSetting(key)) {
    const pending = await saveSettingDraft(key, out as never);
    revalidatePath("/admin", "layout");
    redirect(to(pending ? `draft=${Date.now().toString(36)}` : "saved=1"));
  }
  await saveSetting(key, out as never);
  revalidatePath("/", "layout");
  redirect(to("saved=1"));
}
