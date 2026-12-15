"use server";
import { cookies } from "next/headers";
import { asLang, LANG_COOKIE } from "@/lib/i18n";

/** কাস্টমারের ভাষার পছন্দ এক বছর মনে রাখে */
export async function setLang(lang: string) {
  (await cookies()).set(LANG_COOKIE, asLang(lang), { path: "/", maxAge: 31536000, sameSite: "lax" });
}
