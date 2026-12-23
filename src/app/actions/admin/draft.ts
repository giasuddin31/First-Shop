"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { allowedParts, discardDrafts, publishDrafts } from "@/lib/draft";

/** যে অ্যাডমিন পেজে ছিলেন সেখানেই ফেরত, সাথে ফলাফলের বার্তা */
function goBack(form: FormData, result: "published" | "discarded" | "publishError"): never {
  const raw = String(form.get("_back") || "");
  const url = new URL(/^\/admin(\/|\?|$)/.test(raw) ? raw : "/admin", "http://x");
  for (const k of ["saved", "deleted", "error", "draft", "banners", "published", "discarded", "publishError"]) url.searchParams.delete(k);
  url.searchParams.set(result, Date.now().toString(36));
  redirect(url.pathname + url.search);
}

/** "হোমপেজে আপডেট করুন" — যেসব অংশের পারমিশন আছে শুধু সেগুলোর খসড়া লাইভ হয় */
export async function publishDraftAction(form: FormData) {
  const u = await requireAdmin();
  let ok = true;
  try {
    await publishDrafts(allowedParts(u.permissions));
  } catch (e) {
    console.error("publish draft", e);
    ok = false;
  }
  revalidatePath("/", "layout");
  goBack(form, ok ? "published" : "publishError");
}

export async function discardDraftAction(form: FormData) {
  const u = await requireAdmin();
  await discardDrafts(allowedParts(u.permissions));
  revalidatePath("/admin", "layout");
  goBack(form, "discarded");
}
