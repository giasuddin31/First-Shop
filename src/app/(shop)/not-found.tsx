import Link from "next/link";
import { getT } from "@/lib/i18n/server";
export default async function NotFound() {
  const t = await getT();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-gray-600">{t("পেজটি খুঁজে পাওয়া যায়নি")}</p>
      <Link href="/" className="btn-primary mt-6">{t("হোমপেজে যান")}</Link>
    </div>
  );
}
