import { deliveryLocations } from "@/lib/locations";
import { getSetting } from "@/lib/settings";
import { onlinePaymentEnabled } from "@/lib/sslcommerz";
import { advanceFor } from "@/lib/advance";
import CartCheckout from "@/components/shop/CartCheckout";
import CartSuggestions from "@/components/shop/CartSuggestions";
import { getLang } from "@/lib/i18n/server";
import { localize, makeT, placeName } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: makeT(await getLang())("চেকআউট"), robots: { index: false } };
}

export default async function CheckoutPage() {
  const lang = await getLang();
  const t = makeT(lang);
  const [rawLocations, checkout] = localize(lang, await Promise.all([deliveryLocations(), getSetting("checkout")]));
  const [online, advance] = await Promise.all([onlinePaymentEnabled(), advanceFor(null, lang)]);
  const locations = rawLocations.map((l) => ({ ...l, name: placeName(lang, l.name), zone: t(l.zone) }));
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">{t("চেকআউট")}</h1>
      <CartCheckout locations={locations} texts={{ title: checkout.title, buttonText: checkout.buttonText, note: checkout.note, onlineNote: checkout.onlineNote, online, advance }} />
      <CartSuggestions title={t("অর্ডারের সাথে এগুলোও নিতে পারেন")} />
    </div>
  );
}
