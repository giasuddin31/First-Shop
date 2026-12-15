import "server-only";
import { db } from "./db";

export async function deliveryLocations() {
  const zones = await db.deliveryZone.findMany({
    orderBy: { sortOrder: "asc" },
    include: { locations: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] } },
  });
  return zones.flatMap((z) => z.locations.map((l) => ({ id: l.id, name: l.name, zone: z.name, charge: z.charge })));
}
