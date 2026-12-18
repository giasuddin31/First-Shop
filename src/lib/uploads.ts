import "server-only";
import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import sharp from "sharp";

// "~/shop-uploads" লিখলে হোম ফোল্ডারের ভেতরে — Hostinger-এ সাইট আপডেট (redeploy) করলেও ছবি মোছে না
const RAW_UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";
export const UPLOAD_DIR = path.resolve(RAW_UPLOAD_DIR.replace(/^~(?=$|[\\/])/, os.homedir()));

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

// ───────────── কাস্টমারের প্রোফাইল ছবি ─────────────

export const AVATAR_MAX_BYTES = 3 * 1024 * 1024; // সার্ভার অ্যাকশনের সীমাও ৩MB; বড় ছবি ব্রাউজারেই ছোট করা হয়
export const AVATAR_SIZE = 400;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const AVATAR_FORMATS = ["jpeg", "png", "webp", "heif"];

/**
 * ছবি যাচাই করে ৪০০×৪০০ বর্গাকার WebP বানায়।
 * ফাইলের নাম/টাইপ বিশ্বাস না করে sharp দিয়ে আসল ফরম্যাট দেখে নেয়; মেটাডেটা (GPS ইত্যাদি) বাদ যায়।
 */
export async function processAvatar(buf: Buffer, mime = ""): Promise<Buffer> {
  if (!buf.length) throw new Error("একটা ছবি বাছাই করুন");
  if (buf.length > AVATAR_MAX_BYTES) throw new Error("ছবি ৩MB-এর বেশি হতে পারবে না");
  if (mime && !AVATAR_TYPES.includes(mime)) throw new Error("শুধু JPG, PNG বা WebP ছবি দেওয়া যাবে");
  let format: string | undefined;
  try {
    format = (await sharp(buf, { limitInputPixels: 40_000_000 }).metadata()).format;
  } catch {
    throw new Error("ছবিটা খোলা যাচ্ছে না — অন্য একটা ছবি দিন");
  }
  if (!format || !AVATAR_FORMATS.includes(format)) throw new Error("শুধু JPG, PNG বা WebP ছবি দেওয়া যাবে");
  try {
    return await sharp(buf, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "attention" })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new Error("ছবিটা খোলা যাচ্ছে না — অন্য একটা ছবি দিন");
  }
}

/** প্রোফাইল ছবি সেভ করে পাবলিক URL ফেরত দেয় (নাম র‍্যান্ডম, তাই অনুমান করা যায় না) */
export async function saveAvatar(file: File): Promise<string> {
  const out = await processAvatar(Buffer.from(await file.arrayBuffer()), file.type);
  const dir = path.join(UPLOAD_DIR, "avatars");
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomBytes(12).toString("hex")}.webp`;
  await fs.writeFile(path.join(dir, name), out);
  return `/uploads/avatars/${name}`;
}

/** পুরনো প্রোফাইল ছবি মুছে ফেলে; শুধু avatars ফোল্ডারের ভেতরের ফাইল */
export async function deleteAvatar(url: string | null | undefined) {
  if (!url || !/^\/uploads\/avatars\/[a-f0-9]{24}\.webp$/.test(url)) return;
  await fs.unlink(path.join(UPLOAD_DIR, "avatars", path.basename(url))).catch(() => {});
}

// ───────────── লিংক থেকে ছবি নামানো (Excel ইমপোর্ট) ─────────────

const REMOTE_MAX = 15 * 1024 * 1024;
const REMOTE_FORMATS = ["jpeg", "png", "webp", "gif", "avif", "heif"];

/** লোকাল/প্রাইভেট নেটওয়ার্কের ঠিকানা কিনা (সার্ভারের ভেতরের কিছু যেন লিংক দিয়ে পড়া না যায়) */
export function isPrivateAddress(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/i, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const s = ip.toLowerCase();
  return s === "::" || s === "::1" || s.startsWith("fc") || s.startsWith("fd") || s.startsWith("fe80");
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error("লিংক ঠিক নেই"); }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("শুধু http/https লিংক");
  if (u.username || u.password) throw new Error("লিংক ঠিক নেই");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("এই ঠিকানা থেকে ছবি নেওয়া যাবে না");
  const { isIP } = await import("node:net");
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new Error("এই ঠিকানা থেকে ছবি নেওয়া যাবে না");
    return u;
  }
  const { lookup } = await import("node:dns/promises");
  const addrs = await lookup(host, { all: true }).catch(() => null);
  if (!addrs) {
    // সার্ভার যদি প্রক্সি দিয়ে বাইরে যায় (NODE_USE_ENV_PROXY), নাম প্রক্সিই খোঁজে
    if (process.env.NODE_USE_ENV_PROXY === "1" && (process.env.HTTPS_PROXY || process.env.https_proxy)) return u;
    throw new Error("সাইট খুঁজে পাওয়া যায়নি");
  }
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new Error("এই ঠিকানা থেকে ছবি নেওয়া যাবে না");
  return u;
}

/**
 * ছবির লিংক থেকে ছবি নামিয়ে নিজের স্টোরেজে WebP (সর্বোচ্চ ১৬০০px) করে রাখে, নিজের পাবলিক URL ফেরত দেয়।
 * অন্য সাইটে সরাসরি লিংক (hotlink) রাখা হয় না — ওই সাইট বন্ধ হলেও ছবি থাকবে।
 */
export async function saveRemoteImage(raw: string): Promise<string> {
  let url = await assertPublicUrl(raw);
  let res: Response | null = null;
  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(25_000), headers: { "user-agent": "Mozilla/5.0 (shop image import)", accept: "image/*" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = await assertPublicUrl(new URL(res.headers.get("location")!, url).toString());
      continue;
    }
    break;
  }
  if (!res || !res.ok || !res.body) throw new Error(`ডাউনলোড হয়নি (${res?.status ?? "?"})`);
  if (Number(res.headers.get("content-length") || 0) > REMOTE_MAX) throw new Error("ছবি ১৫MB-এর বেশি");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > REMOTE_MAX) throw new Error("ছবি ১৫MB-এর বেশি");
    chunks.push(chunk);
  }
  const buf = Buffer.concat(chunks);
  let format: string | undefined;
  try { format = (await sharp(buf, { limitInputPixels: 60_000_000 }).metadata()).format; } catch { /* নিচে এরর */ }
  if (!format || !REMOTE_FORMATS.includes(format)) throw new Error("লিংকে ছবি পাওয়া যায়নি");
  const now = new Date();
  const sub = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const dir = path.join(UPLOAD_DIR, sub);
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomBytes(8).toString("hex")}.webp`;
  await sharp(buf, { limitInputPixels: 60_000_000 }).rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 }).toFile(path.join(dir, name));
  return `/uploads/${sub}/${name}`;
}
