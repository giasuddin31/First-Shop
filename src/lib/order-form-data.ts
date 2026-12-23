import "server-only";
import { db } from "./db";
import { deliveryLocations } from "./locations";

/** অ্যাডমিনের অর্ডার ফর্মে লাগে এমন প্রোডাক্ট ও জেলার তালিকা */
export async function orderFormData() {
  const [products, locations] = await Promise.all([
    db.product.findMany({
      where: { active: true }, orderBy: { name: "asc" },
      select: {
        id: true, name: true, sku: true, price: true, stock: true, trackStock: true,
        colors: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true } },
        sizes: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, priceDiff: true } },
      },
    }),
    deliveryLocations(),
  ]);
  return { products: products.map(({ trackStock, stock, ...p }) => ({ ...p, stock: trackStock ? stock : null })), locations };
}
