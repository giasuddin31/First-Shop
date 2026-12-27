import { getSetting } from "@/lib/settings";
import { ANDROID_PACKAGE, parseFingerprints } from "@/lib/android-app";

export const dynamic = "force-dynamic";

/** Android অ্যাপ আর এই সাইট যে একই মালিকের, তার প্রমাণ — না মিললে অ্যাপের উপরে ব্রাউজারের ঠিকানা-বার দেখায় */
export async function GET() {
  const prints = parseFingerprints((await getSetting("app")).certSha256);
  return Response.json(
    prints.length
      ? [{
          relation: ["delegate_permission/common.handle_all_urls"],
          target: { namespace: "android_app", package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: prints },
        }]
      : [],
  );
}
