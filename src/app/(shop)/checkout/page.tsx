import { deliveryLocations } from "@/lib/locations";
import { getSetting } from "@/lib/settings";
import CartCheckout from "@/components/shop/CartCheckout";
import CartSuggestions from "@/components/shop/CartSuggestions";

export const metadata = { title: "চেকআউট", robots: { index: false } };

export default async function CheckoutPage() {
  const [locations, checkout] = await Promise.all([deliveryLocations(), getSetting("checkout")]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">চেকআউট</h1>
      <CartCheckout locations={locations} texts={checkout} />
      <CartSuggestions title="অর্ডারের সাথে এগুলোও নিতে পারেন" />
    </div>
  );
}
