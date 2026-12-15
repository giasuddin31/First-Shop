"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { removeCustomerAvatar, uploadCustomerAvatar, type AvatarState } from "@/app/actions/account";
import Avatar from "./Avatar";
import { useT } from "./LangProvider";

const LIMIT = 3 * 1024 * 1024;

/** বড় ছবি ব্রাউজারেই ছোট করে নেয় (সর্বোচ্চ ১২০০px JPEG), যাতে মোবাইলের বড় ছবিও আপলোড হয় */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= LIMIT && file.type !== "image/heic") { bmp.close(); return file; }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
    return blob ? new File([blob], "avatar.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // ব্রাউজার পড়তে না পারলে সার্ভার যাচাই করবে
  }
}

export default function AvatarForm({ src, name }: { src: string | null; name: string }) {
  const [upState, upload, uploading] = useActionState(uploadCustomerAvatar, undefined);
  const [rmState, remove, removing] = useActionState(removeCustomerAvatar, undefined);
  const [localError, setLocalError] = useState<string | null>(null);
  const [last, setLast] = useState<"up" | "rm" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const t = useT();
  const busy = uploading || removing;
  const state: AvatarState = last === "rm" ? rmState : upState;
  const msg = localError || state?.error;

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setLocalError(null);
    if (!f.type.startsWith("image/")) return setLocalError(t("শুধু JPG, PNG বা WebP ছবি দেওয়া যাবে"));
    const small = await shrink(f);
    if (small.size > LIMIT) return setLocalError(t("ছবি ৩MB-এর বেশি — ছোট একটা ছবি দিন"));
    const fd = new FormData();
    fd.set("avatar", small);
    setLast("up");
    startTransition(() => upload(fd));
  }

  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className="group relative rounded-full" aria-label={t("প্রোফাইল ছবি বদলান")}>
        <Avatar src={src} name={name} size={80} className={busy ? "opacity-50" : ""} />
        <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-accent text-white"><Camera size={14} /></span>
      </button>
      <div className="min-w-0 space-y-1.5 text-sm">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn-outline px-3 py-1.5 text-xs">
            {uploading ? t("আপলোড হচ্ছে...") : src ? t("ছবি বদলান") : t("ছবি দিন")}
          </button>
          {src && (
            <button type="button" disabled={busy} onClick={() => { setLast("rm"); setLocalError(null); startTransition(() => remove()); }} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-red-600 hover:bg-red-50">
              <Trash2 size={13} /> {(removing ? t("সরানো হচ্ছে...") : t("সরান"))}
            </button>
          )}
        </div>
        {msg ? <p className="text-xs text-red-600">{t(msg)}</p> : state?.ok ? <p className="text-xs text-green-700">{t(state.ok)}</p> : <p className="text-xs text-gray-500">{t("JPG, PNG বা WebP")}</p>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={onPick} className="hidden" />
    </div>
  );
}
