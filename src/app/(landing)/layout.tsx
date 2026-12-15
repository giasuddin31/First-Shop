import { getSetting } from "@/lib/settings";
import Tracking from "@/components/shop/Tracking";

export const dynamic = "force-dynamic";

export default async function LandingLayout({ children }: { children: React.ReactNode }) {
  const general = await getSetting("general");
  return (
    <div style={{ ["--brand" as string]: general.primaryColor, ["--accent" as string]: general.accentColor }}>
      <Tracking />
      {children}
    </div>
  );
}
