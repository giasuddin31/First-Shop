import "server-only";
import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import sharp from "sharp";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");

const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };
const MAX_IMAGE = 15 * 1024 * 1024;
const MAX_VIDEO = 100 * 1024 * 1024;

/** ছবি → WebP (সর্বোচ্চ ১৬০০px) করে সেভ; ভিডিও সরাসরি সেভ। ফেরত দেয় পাবলিক URL */
export async function saveUpload(file: File): Promise<string> {
  const now = new Date();
  const sub = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const dir = path.join(UPLOAD_DIR, sub);
  await fs.mkdir(dir, { recursive: true });
  const id = crypto.randomBytes(8).toString("hex");
  const buf = Buffer.from(await file.arrayBuffer());

  if (VIDEO_TYPES[file.type]) {
    if (buf.length > MAX_VIDEO) throw new Error("ভিডিও ১০০MB-এর বেশি হতে পারবে না");
    const name = `${id}.${VIDEO_TYPES[file.type]}`;
    await fs.writeFile(path.join(dir, name), buf);
    return `/uploads/${sub}/${name}`;
  }
  if (!file.type.startsWith("image/")) throw new Error("শুধু ছবি বা MP4/WebM ভিডিও আপলোড করা যাবে");
  if (buf.length > MAX_IMAGE) throw new Error("ছবি ১৫MB-এর বেশি হতে পারবে না");
  if (file.type === "image/svg+xml") throw new Error("SVG সাপোর্টেড নয় — PNG/JPG দিন");
  const name = `${id}.webp`;
  await sharp(buf).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 }).toFile(path.join(dir, name));
  return `/uploads/${sub}/${name}`;
}
