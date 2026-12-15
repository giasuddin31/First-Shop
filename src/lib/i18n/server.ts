import "server-only";
import { cookies } from "next/headers";
import { asLang, LANG_COOKIE, makeT, type Lang } from "./index";

/** এই রিকোয়েস্টের ভাষা (কুকি না থাকলে বাংলা) */
export async function getLang(): Promise<Lang> {
  return asLang((await cookies()).get(LANG_COOKIE)?.value);
}

export async function getT() {
  return makeT(await getLang());
}
